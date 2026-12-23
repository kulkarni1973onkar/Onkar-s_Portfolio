---
title: "Hybrid Search: BM25 and Vector Retrieval for a Portfolio Assistant"
description: Combining keyword and semantic retrieval with reciprocal rank fusion.
category: AI Engineering
date: 2026-12-23
published: true
---

I built a retrieval service that answers questions from a small knowledge base made from the same content file that renders these pages. This note describes how it picks which facts to give the model. The live site sends the whole portfolio with each question instead, because it is small, so this service is not deployed here. The code is in `services/ai/app/retrieval.py`.

## Why one retriever is not enough

Vector search matches meaning. A question about "asynchronous messaging" can find a chunk that only says "Kafka". It is weaker on exact tokens such as `LFEL1012`, a company name or a library.

BM25 is the opposite: excellent on exact terms, blind to paraphrase. A recruiter types both kinds of question.

## Two rankings, one list

```flow
Question: Recruiter's question
Retrieve: BM25 keyword ranking | pgvector similarity ranking
Fuse: Reciprocal rank fusion
Answer: Top chunks to the model | Source links
```

Each query runs against both indexes:

- cosine similarity over embeddings stored in PostgreSQL with `pgvector`
- BM25 over the tokenized chunk text

Their scores are on unrelated scales, so adding them directly is meaningless. Reciprocal rank fusion (RRF) uses only the positions:

```python
def reciprocal_rank_fusion(rankings, k=60):
    scores = {}
    for ranking in rankings:
        for position, chunk_id in enumerate(ranking, start=1):
            scores[chunk_id] = scores.get(chunk_id, 0.0) + 1.0 / (k + position)
    return sorted(scores, key=scores.get, reverse=True)
```

A chunk that both retrievers rank well rises to the top. A chunk that only one of them finds still gets a chance.

## Chunking a profile

The source is structured, so chunks follow its structure: one per job, one per project section, one per skill group. Each carries metadata such as `document_type`, `company` or `project_name`, plus the page it came from. The page link is what lets the assistant cite its source.

## Optional reranking

A cross-encoder reads the question and a candidate chunk together and scores the pair. It is slower, so it only reorders the fused shortlist, and it is off by default on small hosts.

## Measuring it

Retrieval can be tested without any language model. `services/ai/eval/questions.json` lists recruiter-style questions with the sources that should be found, and `eval/run_retrieval_eval.py` reports hit rate and mean reciprocal rank. Generation quality needs a separate evaluation with a real model.
