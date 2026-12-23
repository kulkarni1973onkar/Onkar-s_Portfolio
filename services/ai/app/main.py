"""HTTP API. Internal only: the Spring Boot service is its single caller."""

import json
import logging
import os
import secrets
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

from . import analytics
from .config import Settings
from .documents import build_chunks
from .generation import FALLBACK, build_messages, create_llm, estimate_tokens
from .retrieval import HybridRetriever, excluded_types, retrieval_query

MAX_BODY_BYTES = 40_000
log = logging.getLogger("assistant")


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=800)
    history: list[Turn] = Field(default_factory=list, max_length=6)


def build_retriever(settings: Settings):
    """Loads models, applies migrations and ingests the current content."""
    from .embeddings import FastEmbedder, cross_encoder
    from .store import PgVectorStore

    if not settings.database_url:
        raise RuntimeError("DATABASE_URL is required (PostgreSQL with the pgvector extension).")
    chunks = build_chunks(settings.content_dir)
    embedder = FastEmbedder(settings.embedding_model)
    store = PgVectorStore(settings.database_url)
    store.migrate()
    version, created = store.ingest(chunks, embedder, settings.embedding_model)
    log.info("knowledge base version=%s chunks=%s new=%s", version, len(chunks), created)
    reranker = cross_encoder(settings.rerank_model) if settings.rerank else None
    return HybridRetriever(chunks, embedder, store.search, reranker), store


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def create_app(settings: Settings | None = None, retriever: HybridRetriever | None = None, llm=None) -> FastAPI:
    settings = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        store = None
        if app.state.retriever is None:
            app.state.retriever, store = await run_in_threadpool(build_retriever, settings)
        yield
        if store:
            store.close()

    docs = "/docs" if os.getenv("ENABLE_DOCS") == "true" else None
    app = FastAPI(
        title="Portfolio assistant AI service",
        lifespan=lifespan,
        docs_url=docs,
        redoc_url=None,
        openapi_url="/openapi.json" if docs else None,
    )
    app.state.retriever = retriever
    app.state.llm = llm or (create_llm(settings) if settings.llm_configured else None)

    @app.middleware("http")
    async def limit_body(request: Request, call_next):
        length = request.headers.get("content-length", "0")
        chunked = "chunked" in request.headers.get("transfer-encoding", "")
        if chunked or not length.isdigit() or int(length) > MAX_BODY_BYTES:
            return JSONResponse({"error": "Request body is too large."}, status_code=413)
        return await call_next(request)

    def authorise(request: Request) -> None:
        if not settings.service_token:
            if settings.allow_unauthenticated:
                return
            raise HTTPException(503, "AI_SERVICE_TOKEN is not configured.")
        sent = request.headers.get("authorization", "").removeprefix("Bearer ")
        if not secrets.compare_digest(sent.encode(), settings.service_token.encode()):
            raise HTTPException(401, "Unauthorised.")

    @app.get("/health")
    def health():
        ready = app.state.retriever
        return {"status": "ok", "chunks": len(ready.chunks) if ready else 0, "modelConfigured": app.state.llm is not None}

    @app.get("/v1/status", dependencies=[Depends(authorise)])
    def status():
        return {"available": app.state.llm is not None and app.state.retriever is not None}

    @app.post("/v1/chat/stream", dependencies=[Depends(authorise)])
    async def chat(body: ChatRequest):
        model = app.state.llm
        if model is None or app.state.retriever is None:
            raise HTTPException(503, "The language model is not configured.")
        return StreamingResponse(
            answer(app.state.retriever, model, settings, body),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    return app


async def answer(retriever: HybridRetriever, llm, settings: Settings, body: ChatRequest):
    history = [turn.model_dump() for turn in body.history]
    category = analytics.categorise(body.message)
    meta = {"category": category, "answered": False, "project": None, "inputTokens": 0, "outputTokens": 0}
    try:
        query = retrieval_query(body.message, history)
        found = await run_in_threadpool(retriever.search, query, settings.top_k, excluded_types(query))

        # Nothing relevant was retrieved: answer without spending a model call.
        if not history and not found.keyword_hits and found.best_similarity < settings.min_similarity:
            yield sse("token", {"text": FALLBACK})
            yield sse("meta", meta)
            yield sse("done", {})
            return

        messages = build_messages(body.message, history, found.chunks)
        text, usage = "", None
        async for part in llm.astream(messages):
            usage = getattr(part, "usage_metadata", None) or usage
            if part.text:
                text += part.text
                yield sse("token", {"text": part.text})
        if not text:
            raise RuntimeError("The model returned an empty answer.")

        meta["answered"] = FALLBACK not in text
        meta["inputTokens"] = usage["input_tokens"] if usage else estimate_tokens("".join(m.text for m in messages))
        meta["outputTokens"] = usage["output_tokens"] if usage else estimate_tokens(text)
        if category in {"projects", "ai"}:
            meta["project"] = next((c.metadata.get("project_slug") for c in found.chunks[:2] if c.metadata.get("project_slug")), None)
        if meta["answered"]:
            sources = {}
            for chunk in found.chunks[:3]:
                sources.setdefault(chunk.url, {"title": chunk.title.split(" - ")[0], "url": chunk.url})
            yield sse("sources", {"sources": list(sources.values())})
        yield sse("meta", meta)
        yield sse("done", {})
    except Exception as error:  # Provider errors must not leak keys, URLs or stack traces.
        log.error("chat failed: %s", type(error).__name__)
        yield sse("error", {"message": "The assistant could not finish that answer. Please try again."})


logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
app = create_app()
