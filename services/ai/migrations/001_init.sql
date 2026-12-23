-- Safe to run repeatedly; the service applies it at startup.
CREATE EXTENSION IF NOT EXISTS vector;
CREATE SCHEMA IF NOT EXISTS rag;

-- One row per version of the knowledge base (content + embedding model).
CREATE TABLE IF NOT EXISTS rag.document_versions (
    id              BIGSERIAL PRIMARY KEY,
    content_hash    TEXT        NOT NULL UNIQUE,
    embedding_model TEXT        NOT NULL,
    chunk_count     INTEGER     NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rag.chunks (
    version_id BIGINT      NOT NULL REFERENCES rag.document_versions (id) ON DELETE CASCADE,
    chunk_id   TEXT        NOT NULL,
    title      TEXT        NOT NULL,
    source_url TEXT        NOT NULL,
    content    TEXT        NOT NULL,
    metadata   JSONB       NOT NULL DEFAULT '{}'::jsonb,
    embedding  vector(384) NOT NULL,
    PRIMARY KEY (version_id, chunk_id)
);
-- The corpus is a few dozen rows, so exact search is used and no ANN index is needed.
