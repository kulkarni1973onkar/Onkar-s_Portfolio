import os
from dataclasses import dataclass, field
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]


def _flag(name: str, default: bool = False) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes"}


@dataclass(frozen=True)
class Settings:
    database_url: str = field(default_factory=lambda: os.getenv("DATABASE_URL", ""))
    content_dir: Path = field(default_factory=lambda: Path(os.getenv("CONTENT_DIR", REPO_ROOT / "content")))

    service_token: str = field(default_factory=lambda: os.getenv("AI_SERVICE_TOKEN", ""))
    allow_unauthenticated: bool = field(default_factory=lambda: _flag("ALLOW_UNAUTHENTICATED"))

    llm_base_url: str = field(default_factory=lambda: os.getenv("LLM_BASE_URL", ""))
    llm_api_key: str = field(default_factory=lambda: os.getenv("LLM_API_KEY", ""))
    llm_model: str = field(default_factory=lambda: os.getenv("LLM_MODEL", ""))
    llm_reasoning_effort: str = field(default_factory=lambda: os.getenv("LLM_REASONING_EFFORT", ""))
    llm_max_tokens: int = field(default_factory=lambda: int(os.getenv("LLM_MAX_TOKENS", "600")))
    llm_timeout: float = field(default_factory=lambda: float(os.getenv("LLM_TIMEOUT_SECONDS", "30")))
    llm_stream_usage: bool = field(default_factory=lambda: _flag("LLM_STREAM_USAGE", True))

    embedding_model: str = field(default_factory=lambda: os.getenv("EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5"))
    top_k: int = field(default_factory=lambda: int(os.getenv("RETRIEVAL_TOP_K", "6")))
    min_similarity: float = field(default_factory=lambda: float(os.getenv("MIN_SIMILARITY", "0.62")))
    rerank: bool = field(default_factory=lambda: _flag("RERANK"))
    rerank_model: str = field(default_factory=lambda: os.getenv("RERANK_MODEL", "Xenova/ms-marco-MiniLM-L-6-v2"))

    @property
    def llm_configured(self) -> bool:
        # Hosted providers need a key; local servers such as Ollama only need a base URL.
        return bool(self.llm_model and (self.llm_api_key or self.llm_base_url))
