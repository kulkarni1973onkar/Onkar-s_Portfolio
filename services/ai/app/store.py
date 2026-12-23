"""PostgreSQL + pgvector storage with content-hash versioning."""

import hashlib
import json
from pathlib import Path

from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool

from .documents import Chunk

MIGRATIONS = Path(__file__).resolve().parents[1] / "migrations"
KEEP_VERSIONS = 3
LOCK_KEY = 727_001


def _literal(vector: list[float]) -> str:
    return "[" + ",".join(f"{value:.7f}" for value in vector) + "]"


def content_hash(chunks: list[Chunk], model: str) -> str:
    payload = [model, [[c.id, c.url, c.text, c.metadata] for c in chunks]]
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()


class PgVectorStore:
    def __init__(self, dsn: str):
        # check_connection replaces connections dropped by hosts that suspend idle databases.
        self.pool = ConnectionPool(dsn, min_size=1, max_size=4, check=ConnectionPool.check_connection, open=True)
        self.version_id: int | None = None

    def close(self) -> None:
        self.pool.close()

    def migrate(self) -> None:
        with self.pool.connection() as conn:
            conn.execute("SELECT pg_advisory_xact_lock(%s)", (LOCK_KEY,))
            for script in sorted(MIGRATIONS.glob("*.sql")):
                conn.execute(script.read_text(encoding="utf-8"))

    def ingest(self, chunks: list[Chunk], embedder, model: str) -> tuple[int, bool]:
        """Returns (version id, whether new embeddings were written)."""
        digest = content_hash(chunks, model)
        with self.pool.connection() as conn:
            conn.execute("SELECT pg_advisory_xact_lock(%s)", (LOCK_KEY,))
            row = conn.execute("SELECT id FROM rag.document_versions WHERE content_hash = %s", (digest,)).fetchone()
            created = row is None
            if created:
                vectors = embedder.embed_documents([c.text for c in chunks])
                row = conn.execute(
                    "INSERT INTO rag.document_versions (content_hash, embedding_model, chunk_count) "
                    "VALUES (%s, %s, %s) RETURNING id",
                    (digest, model, len(chunks)),
                ).fetchone()
                with conn.cursor() as cursor:
                    cursor.executemany(
                        "INSERT INTO rag.chunks (version_id, chunk_id, title, source_url, content, metadata, embedding) "
                        "VALUES (%s, %s, %s, %s, %s, %s, %s::vector)",
                        [
                            (row[0], c.id, c.title, c.url, c.text, Jsonb(c.metadata), _literal(v))
                            for c, v in zip(chunks, vectors, strict=True)
                        ],
                    )
                conn.execute(
                    "DELETE FROM rag.document_versions WHERE id NOT IN "
                    "(SELECT id FROM rag.document_versions ORDER BY id DESC LIMIT %s) AND id <> %s",
                    (KEEP_VERSIONS, row[0]),
                )
        self.version_id = row[0]
        return self.version_id, created

    def search(self, embedding: list[float], limit: int, allowed: list[str]) -> list[tuple[str, float]]:
        vector = _literal(embedding)
        with self.pool.connection() as conn:
            rows = conn.execute(
                "SELECT chunk_id, 1 - (embedding <=> %s::vector) FROM rag.chunks "
                "WHERE version_id = %s AND chunk_id = ANY(%s) "
                "ORDER BY embedding <=> %s::vector LIMIT %s",
                (vector, self.version_id, allowed, vector, limit),
            ).fetchall()
        return [(chunk_id, float(similarity)) for chunk_id, similarity in rows]
