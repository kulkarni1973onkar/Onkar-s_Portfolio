"""Local ONNX models via fastembed, so retrieval needs no API key."""

from fastembed import TextEmbedding


class FastEmbedder:
    def __init__(self, model: str):
        self.model = TextEmbedding(model)

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [vector.tolist() for vector in self.model.embed(texts)]

    def embed_query(self, text: str) -> list[float]:
        return next(iter(self.model.query_embed([text]))).tolist()


def cross_encoder(model: str):
    """Optional reranker, loaded only when enabled because it costs memory and latency."""
    from fastembed.rerank.cross_encoder import TextCrossEncoder

    encoder = TextCrossEncoder(model)
    return lambda query, documents: list(encoder.rerank(query, documents))
