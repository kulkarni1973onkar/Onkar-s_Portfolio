# Deployment

## Simple setup (what the live site uses)

No database or backend. In the Vercel project's environment variables, add
`OPENAI_API_KEY`, then redeploy. `OPENAI_MODEL` (default `gpt-6-luna`) and
`DAILY_CHAT_LIMIT` (default 300) are optional. Leave `BACKEND_URL` unset. Set a
monthly budget with the provider: the in-app limits are per server instance.

The rest of this page covers the optional full setup.

```
Browser ──> Next.js (Vercel) ──> Spring Boot API ──> FastAPI AI service ──> LLM provider
                                        │                    │
                                        └──── PostgreSQL + pgvector ────┘
```

The website works on its own. Without the backend the assistant says it is offline
and the contact form uses EmailJS.

## 1. What you need

| Item | Notes |
| --- | --- |
| PostgreSQL with `pgvector` | Neon, Supabase or any managed Postgres 14+ that allows `CREATE EXTENSION vector` |
| LLM API key | Any OpenAI-compatible provider (OpenAI, Gemini, Groq, OpenRouter) |
| Container host | `render.yaml` is provided; any Docker host works |
| Vercel project | The existing one |

Set a monthly spend limit in the LLM provider's dashboard. The built-in daily token
budget is held in memory and resets if the API restarts.

## 2. Database

Create the database. No manual SQL is needed:

- the AI service creates the `vector` extension and the `rag` schema
  (`services/ai/migrations/001_init.sql`) and loads the content at startup;
- Spring Boot creates the `app` schema with Flyway
  (`services/api/src/main/resources/db/migration`).

## 3. Backend (Render)

1. In Render choose **New > Blueprint** and select this repository.
2. Enter the values it asks for:

| Service | Variable | Value |
| --- | --- | --- |
| portfolio-ai | `DATABASE_URL` | `postgresql://USER:PASSWORD@HOST/DB?sslmode=require` |
| portfolio-ai | `LLM_API_KEY`, `LLM_MODEL` | From your provider |
| portfolio-ai | `LLM_BASE_URL` | Empty for OpenAI, otherwise the provider's `/v1` URL |
| portfolio-api | `JDBC_DATABASE_URL` | `jdbc:postgresql://HOST/DB?sslmode=require` |
| portfolio-api | `DATABASE_USER`, `DATABASE_PASSWORD` | Database credentials |
| portfolio-api | `AI_SERVICE_URL` | The public URL of portfolio-ai |

Render generates `AI_SERVICE_TOKEN`, `PROXY_SHARED_SECRET` and `ADMIN_TOKEN`.

The AI service used about 280 MB of memory in a local measurement (reranking off).
Free instances sleep when idle, so the first question after a pause can fail or show
"offline" while they wake. Use an always-on instance if that matters.

## 4. Website (Vercel)

In the project's environment variables:

| Variable | Value |
| --- | --- |
| `BACKEND_URL` | Public URL of portfolio-api |
| `PROXY_SHARED_SECRET` | The value Render generated for portfolio-api |
| `NEXT_PUBLIC_SITE_URL` | The production URL (optional; defaults to the current one) |

The project's **Framework Preset** must be Next.js (`vercel.json` sets it). Then redeploy.

## 5. Check it

```
curl https://<api>/actuator/health            # {"status":"UP"}
curl https://<ai>/health                      # chunks > 0, modelConfigured true
curl https://<site>/api/health                # backendConfigured true
curl https://<site>/api/chat                  # {"available":true}
E2E_BASE_URL=https://<site> npx playwright test
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://<api>/api/v1/admin/analytics
```

Then ask the assistant the suggested questions and compare the answers with the pages.

## Optional: contact email from the server

Set `SMTP_ENABLED=true`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`,
`CONTACT_RECIPIENT` and `MAIL_FROM` on portfolio-api. STARTTLS is required.

## All variables

See [`.env.example`](../.env.example). Less common ones:

| Variable | Service | Default | Purpose |
| --- | --- | --- | --- |
| `ALLOWED_ORIGINS` | API | none | Browser origins allowed to call the API directly |
| `ALLOW_DIRECT_CALLS` | API | `false` | Local development only: skip the proxy secret |
| `EMBEDDING_MODEL` | AI | `BAAI/bge-small-en-v1.5` | Must produce 384-dimension vectors |
| `RETRIEVAL_TOP_K` | AI | `6` | Chunks given to the model |
| `MIN_SIMILARITY` | AI | `0.62` | Below this, with no keyword match, no model call is made |
| `RERANK`, `RERANK_MODEL` | AI | off | Cross-encoder reranking; uses more memory |
| `ENABLE_DOCS` | AI | off | Serve the OpenAPI UI at `/docs` |
| `ALLOW_UNAUTHENTICATED` | AI | `false` | Local development only |

## Updating content

Edit `content/portfolio.json` or `content/notes/` and redeploy both the website and
the AI service. A changed knowledge base is stored as a new version; the last three
are kept.

## Rolling back the website

The previous static site is in `legacy/`. In Vercel, **Instant Rollback** to the last
deployment before this change restores it.
