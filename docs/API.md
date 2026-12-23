# API reference

Errors are JSON: `{"error": "message"}`; validation errors add `"errors": {field: message}`.

## Website (Next.js), public

| Method and path | Body | Response |
| --- | --- | --- |
| `GET /api/health` | | `{status, backendConfigured}` |
| `GET /api/chat` | | `{available}` |
| `POST /api/chat` | chat request | event stream |
| `POST /api/contact` | contact request | `{status: "delivered" \| "relay"}` |

`relay` means the server has no mailer and the browser should send through EmailJS.
Both POST routes require a same-origin request and are rate limited.

**Chat request**

```json
{
  "sessionId": "uuid",
  "message": "1 to 800 characters",
  "history": [{ "role": "user | assistant", "content": "up to 2000 characters" }]
}
```

`history` holds at most 6 turns.

**Events**

| Event | Data |
| --- | --- |
| `token` | `{"text": "..."}` |
| `sources` | `{"sources": [{"title": "...", "url": "/projects/..."}]}` |
| `error` | `{"message": "..."}` |
| `done` | `{}` (a stream without it was interrupted) |

**Contact request:** `name` (2-100), `email`, `subject` (2-150), `message` (10-4000),
`website` (honeypot, leave empty).

## Spring Boot API

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /api/v1/chat/status` | public | Model reachable and budget left |
| `POST /api/v1/chat` | `X-Proxy-Secret` | Stream an answer |
| `POST /api/v1/contact` | `X-Proxy-Secret` | Email a message |
| `GET /api/v1/admin/analytics?days=30` | `Authorization: Bearer ADMIN_TOKEN` | Usage metrics |
| `GET /actuator/health` | public | Health |

`X-Client-Ip` is used for rate limiting only when the proxy secret is valid.
Status codes: 400, 401, 403, 413, 422, 429 (rate limit or daily budget), 503.

Analytics returns totals (conversations, messages, errors, error rate, unanswered,
average and p95 latency, time to first token, tokens), question categories,
unanswered categories and requested projects.

## AI service (internal)

Every path except `/health` needs `Authorization: Bearer AI_SERVICE_TOKEN`.

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Chunk count and whether a model is configured |
| `GET /v1/status` | `{available}` |
| `POST /v1/chat/stream` | `{message, history}`; same events plus `meta` (category, answered, project, tokens), which Spring Boot records and removes |

## Database

```
rag.document_versions (id, content_hash, embedding_model, chunk_count, created_at)
rag.chunks            (version_id, chunk_id, title, source_url, content, metadata, embedding vector(384))
app.chat_events       (id, created_at, session_id, category, project, answered, error,
                       latency_ms, first_token_ms, input_tokens, output_tokens)
```

No message text, IP address or contact-form content is stored. Chat metrics are
deleted after 90 days.
