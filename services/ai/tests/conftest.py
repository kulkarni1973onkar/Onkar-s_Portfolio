import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.config import REPO_ROOT  # noqa: E402
from app.documents import build_chunks  # noqa: E402
from app.retrieval import tokenize  # noqa: E402


class FakeEmbedder:
    """Deterministic bag-of-words vectors, so unit tests need no model download."""

    def embed_query(self, text: str) -> list[float]:
        vector = [0.0] * 384
        for token in tokenize(text) or re.findall(r"\w+", text):
            vector[sum(token.encode()) % 384] += 1.0
        norm = sum(v * v for v in vector) ** 0.5 or 1.0
        return [v / norm for v in vector]

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self.embed_query(t) for t in texts]


@pytest.fixture(scope="session")
def chunks():
    return build_chunks(REPO_ROOT / "content")


@pytest.fixture(scope="session")
def embedder():
    return FakeEmbedder()


@pytest.fixture(scope="session")
def memory_retriever(chunks, embedder):
    from app.retrieval import HybridRetriever

    vectors = dict(zip([c.id for c in chunks], embedder.embed_documents([c.text for c in chunks])))

    def search(query, limit, allowed):
        scored = [(i, sum(a * b for a, b in zip(query, vectors[i]))) for i in allowed]
        return sorted(scored, key=lambda pair: pair[1], reverse=True)[:limit]

    return HybridRetriever(chunks, embedder, search)


@pytest.fixture(scope="session")
def database_url(tmp_path_factory):
    pgserver = pytest.importorskip("pgserver")
    server = pgserver.get_server(tmp_path_factory.mktemp("pg") / "data")
    yield server.get_uri()
    server.cleanup()
