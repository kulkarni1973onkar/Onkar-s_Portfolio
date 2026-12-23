# Build from the repository root so the content files are included:
#   docker build -f services/ai/Dockerfile .
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 FASTEMBED_CACHE_PATH=/opt/models
WORKDIR /srv/ai

COPY services/ai/requirements.txt .
RUN pip install -r requirements.txt
# Download the embedding model at build time so cold starts do not.
RUN python -c "from fastembed import TextEmbedding; TextEmbedding('BAAI/bge-small-en-v1.5')"

COPY services/ai/app app
COPY services/ai/migrations migrations
COPY content /srv/content
ENV CONTENT_DIR=/srv/content

RUN useradd --system app && chown -R app /opt/models
USER app
EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
