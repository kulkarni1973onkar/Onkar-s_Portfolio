"""Retrieval-only evaluation. Needs DATABASE_URL; does not call a language model.

    python eval/run_retrieval_eval.py [--verbose]

An expected entry matches a chunk id exactly or as a prefix (so
"project:medledger-ai" matches any of that project's sections).
Unanswerable questions report whether the pre-model gate would stop them; the
rest must be handled by the model's grounding instructions.
"""

import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import Settings  # noqa: E402
from app.main import build_retriever  # noqa: E402
from app.retrieval import excluded_types  # noqa: E402

QUESTIONS = Path(__file__).with_name("questions.json")


def matches(chunk_id: str, expected: list[str]) -> bool:
    return any(chunk_id == e or chunk_id.startswith(e + ":") for e in expected)


def evaluate(retriever, settings: Settings, questions: list[dict]) -> dict:
    ranks, latencies, rows = [], [], []
    gated = unanswerable = wrongly_gated = 0
    for item in questions:
        question = item["question"]
        started = time.perf_counter()
        found = retriever.search(question, settings.top_k, excluded_types(question))
        latencies.append((time.perf_counter() - started) * 1000)
        blocked = not found.keyword_hits and found.best_similarity < settings.min_similarity
        ids = [c.id for c in found.chunks]
        if item.get("answerable", True):
            rank = next((i for i, chunk_id in enumerate(ids, 1) if matches(chunk_id, item["expected"])), None)
            ranks.append(rank)
            wrongly_gated += blocked
        else:
            rank = None
            unanswerable += 1
            gated += blocked
        rows.append((question, rank, blocked, found.best_similarity, found.keyword_hits, ids[:3]))
    total = len(ranks)
    return {
        "answerable": total,
        "hit_at_1": sum(r == 1 for r in ranks) / total,
        "hit_at_3": sum(r is not None and r <= 3 for r in ranks) / total,
        f"hit_at_{settings.top_k}": sum(r is not None for r in ranks) / total,
        "mrr": sum(1 / r for r in ranks if r) / total,
        "answerable_wrongly_gated": wrongly_gated,
        "unanswerable": unanswerable,
        "unanswerable_stopped_before_model": gated,
        "median_retrieval_ms": sorted(latencies)[len(latencies) // 2],
        "rows": rows,
    }


def main() -> None:
    settings = Settings()
    retriever, store = build_retriever(settings)
    try:
        report = evaluate(retriever, settings, json.loads(QUESTIONS.read_text(encoding="utf-8")))
    finally:
        store.close()
    rows = report.pop("rows")
    if "--verbose" in sys.argv:
        for question, rank, blocked, similarity, hits, top in rows:
            print(f"rank={rank} gated={blocked} sim={similarity:.3f} bm25={hits} | {question} -> {top}")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
