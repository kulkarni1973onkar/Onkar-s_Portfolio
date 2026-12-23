# Onkar Kulkarni — Portfolio

Backend engineering portfolio with case studies, engineering notes and an AI assistant
that answers from the site's own content.

| Part | Stack | Location |
| --- | --- | --- |
| Website | Next.js 16, React 19, TypeScript | `app/`, `components/`, `lib/` |
| API | Java 21, Spring Boot 4 | `services/api/` |
| AI service | Python 3.12, FastAPI, LangChain, pgvector, BM25 | `services/ai/` |
| Content | One JSON file and Markdown notes | `content/` |
| Previous static site | HTML, CSS, JavaScript (not deployed) | `legacy/` |

## Run the website

```
npm install
npm run dev        # http://localhost:3000
```

## Run the whole stack

With Docker: copy `.env.example` to `.env`, fill it in, then `docker compose up --build`
and start the website with `BACKEND_URL=http://localhost:8080` and the same
`PROXY_SHARED_SECRET`.

Without Docker (needs JDK 21, Maven and Python 3.12):

```
python -m venv services/ai/.venv
services/ai/.venv/bin/pip install -r services/ai/requirements-dev.txt   # Windows: .venv\Scripts\pip
mvn -f services/api/pom.xml package
npm run build
node tests/e2e/stack.mjs                                                # http://127.0.0.1:3100
```

That last command uses a stub in place of the language model.

## Tests

```
npm run typecheck && npm test                 # website unit tests
npm run test:e2e                              # browser tests (needs the build steps above)
cd services/ai && python -m pytest            # AI service
python eval/run_retrieval_eval.py             # retrieval quality (needs DATABASE_URL)
mvn -f services/api/pom.xml verify            # API
```

## Editing content

`content/portfolio.json` drives both the pages and the assistant. Add a note as
`content/notes/<slug>.md` with `published: true` in its front matter.

`highlights` holds the figures shown under the hero. Each one must repeat a figure from the
experience entry it names; a unit test fails otherwise.

## Interface

- Light and dark themes share one set of colour tokens at the top of `app/globals.css`. The
  theme follows the system setting until the visitor switches it, then is remembered.
- `Ctrl`/`⌘` + `K` opens the command menu (`components/CommandPalette.tsx`): sections, case
  studies, notes, actions, or a question for the assistant.
- Motion lives in `components/Effects.tsx` and the stylesheet, with no animation library.
  It is skipped when the visitor asks for reduced motion, and the page reads the same without
  JavaScript.

## More

- [Deployment](docs/DEPLOYMENT.md)
- [API reference](docs/API.md)
- [Evaluation](docs/EVALUATION.md)
