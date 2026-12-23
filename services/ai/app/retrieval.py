"""Hybrid retrieval: BM25 and vector rankings combined with reciprocal rank fusion."""

import math
import re
from collections import Counter
from dataclasses import dataclass
from typing import Callable, Protocol

from .documents import Chunk

TOKEN = re.compile(r"[a-z0-9][a-z0-9+#]*")
STOPWORDS = frozenset(
    """a about an and any are as at be been but by can could did do does for from had has have he her him his
    how i in is it its kind me more my of on onkar or our please she show so some tell that the their them
    there these they this those to us used using was we were what when where which who whom why will with
    would you your kulkarni""".split()
)
# Questions that point back to the previous turn need it to retrieve anything useful.
FOLLOW_UP = frozenset("it that this there those them more one".split())


def tokenize(text: str) -> list[str]:
    tokens = []
    for token in TOKEN.findall(text.lower()):
        if token in STOPWORDS:
            continue
        if len(token) > 3 and token.endswith("s") and not token.endswith("ss"):
            token = token[:-1]
        tokens.append(token)
    return tokens


class BM25:
    def __init__(self, documents: dict[str, str], k1: float = 1.5, b: float = 0.75):
        self.k1, self.b = k1, b
        self.terms = {doc_id: Counter(tokenize(text)) for doc_id, text in documents.items()}
        self.lengths = {doc_id: sum(counts.values()) for doc_id, counts in self.terms.items()}
        self.average = sum(self.lengths.values()) / max(len(self.lengths), 1)
        frequency = Counter(term for counts in self.terms.values() for term in counts)
        total = len(self.terms)
        self.idf = {term: math.log(1 + (total - n + 0.5) / (n + 0.5)) for term, n in frequency.items()}

    def search(self, query: str, limit: int, allowed: set[str] | None = None) -> list[str]:
        wanted = set(tokenize(query))
        scores = {}
        for doc_id, counts in self.terms.items():
            if allowed is not None and doc_id not in allowed:
                continue
            norm = self.k1 * (1 - self.b + self.b * self.lengths[doc_id] / self.average)
            score = sum(
                self.idf[t] * counts[t] * (self.k1 + 1) / (counts[t] + norm) for t in wanted if t in counts
            )
            if score > 0:
                scores[doc_id] = score
        return sorted(scores, key=scores.get, reverse=True)[:limit]


def reciprocal_rank_fusion(rankings, k=60):
    scores = {}
    for ranking in rankings:
        for position, chunk_id in enumerate(ranking, start=1):
            scores[chunk_id] = scores.get(chunk_id, 0.0) + 1.0 / (k + position)
    return sorted(scores, key=scores.get, reverse=True)


class Embedder(Protocol):
    def embed_query(self, text: str) -> list[float]: ...


# (query embedding, limit, allowed chunk ids) -> [(chunk id, cosine similarity)], best first
VectorSearch = Callable[[list[float], int, list[str]], list[tuple[str, float]]]


@dataclass(frozen=True)
class Retrieval:
    chunks: list[Chunk]
    best_similarity: float
    keyword_hits: int


class HybridRetriever:
    def __init__(
        self,
        chunks: list[Chunk],
        embedder: Embedder,
        vector_search: VectorSearch,
        reranker: Callable[[str, list[str]], list[float]] | None = None,
        candidates: int = 12,
    ):
        self.chunks = {chunk.id: chunk for chunk in chunks}
        self.bm25 = BM25({chunk.id: chunk.text for chunk in chunks})
        self.embedder = embedder
        self.vector_search = vector_search
        self.reranker = reranker
        self.candidates = candidates

    def search(self, query: str, top_k: int = 6, exclude_types: frozenset[str] = frozenset()) -> Retrieval:
        allowed = {c.id for c in self.chunks.values() if c.metadata.get("document_type") not in exclude_types}
        keyword = self.bm25.search(query, self.candidates, allowed)
        semantic = self.vector_search(self.embedder.embed_query(query), self.candidates, sorted(allowed))
        ranked = reciprocal_rank_fusion([keyword, [chunk_id for chunk_id, _ in semantic]])
        found = [self.chunks[chunk_id] for chunk_id in ranked[: self.candidates] if chunk_id in self.chunks]
        if self.reranker and found:
            scores = self.reranker(query, [c.text for c in found])
            found = [c for _, c in sorted(zip(scores, found), key=lambda pair: pair[0], reverse=True)]
        return Retrieval(found[:top_k], semantic[0][1] if semantic else 0.0, len(keyword))


def excluded_types(question: str) -> frozenset[str]:
    """Engineering notes describe this site, so they stay out of career questions."""
    wants_notes = re.search(r"\b(note|notes|article|blog|wrote|writing|website|site|assistant|chatbot)\b", question, re.I)
    return frozenset() if wants_notes else frozenset({"note"})


def retrieval_query(message: str, history: list[dict]) -> str:
    previous = next((turn["content"] for turn in reversed(history) if turn["role"] == "user"), "")
    words = set(TOKEN.findall(message.lower()))
    if previous and (words & FOLLOW_UP or len(tokenize(message)) == 0):
        return f"{previous} {message}"
    return message
