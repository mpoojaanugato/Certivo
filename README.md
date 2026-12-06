# ISO 37001:2025 ABMS

Multi-tenant anti-bribery management system for **document control across ISO 37001:2025 clauses**, plus NCR, policy / objectives / COTO, suppliers (business associates), HR, audit, management review, and process control.

The data model is organized so additional management-system standards (ISO 9001, 27001, …) can be added later as separate clause catalogs and module mappings.

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Web | Next.js (App Router) + React + Tailwind + Supabase JS | Matches the mockup UI; auth via Supabase |
| API | FastAPI (Python) | Clear module routers, OpenAPI docs at `/docs` |
| Auth | Supabase Auth (JWT) | Managed users/sessions; JWKS or HS256 verification |
| Data | SQLAlchemy + Alembic | SQLite for local dev; Postgres/Supabase for production |
| Tenancy | Shared-schema multi-tenant | Every business table is scoped by `org_id`; resolved from auth, never trusted from the client |

## Layout

```
apps/web          Next.js UI
apps/api          FastAPI + SQLAlchemy + Alembic
packages/modules  Shared module registry (clause map)
supabase/         Postgres migrations for Supabase
```

Each QMS area is a **module**: a sidebar item, a Next.js route, a FastAPI router, and one or more tables. Add a new ISO process by copying that pattern — do not fork the shell.

## Multi-tenancy & auth

- `organizations` is the tenant. `users` mirrors Supabase Auth users; `org_memberships` maps users → orgs with roles (`owner` / `admin` / `member`).
- `AuthMiddleware` (`apps/api/app/auth.py`) verifies the `Authorization: Bearer <supabase-jwt>` on every request, upserts the user, resolves the active org from the `X-Org-Id` (or `X-Org-Slug`) header against the caller's memberships, and stores both in request context. All existing `get_org(db)` call sites are automatically tenant-scoped.
- **Dev mode**: when `SUPABASE_URL` is unset (or `AUTH_REQUIRED` is false and no token is sent), the API uses a synthetic `dev-local-user` that implicitly owns every org, and the org is chosen by `X-Org-Id` / `X-Org-Slug` / first org. Local development works with zero auth setup.
- The web app sends the session token and selected org automatically (`apps/web/lib/api.ts`); the header org switcher reloads the app on tenant change.

## Run locally (dev mode, no Supabase needed)

Terminal 1 — API:

```bash
cd apps/api
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Terminal 2 — Web:

```bash
cd apps/web
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (or 3001 if 3000 is busy). API docs: [http://localhost:8000/docs](http://localhost:8000/docs).

Seed data creates **Uno Corp** (`UC-DC-NNN` numbering); you can create more organizations from the header switcher.

## Run with Supabase Auth (production-like)

1. Create a Supabase project; enable Email auth.
2. API env (`apps/api/.env`):

   ```
   # Supabase direct host (db.<ref>.supabase.co) is IPv6-only — use the
   # Supavisor pooler instead. Region for this project: ap-northeast-1.
   DATABASE_URL=postgresql+psycopg://postgres.YOUR_PROJECT_REF:YOUR_DB_PASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres
   SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   AUTH_REQUIRED=true
   # SUPABASE_JWT_SECRET=...   # only if the project still uses legacy HS256 keys; JWKS is used otherwise
   API_CORS_ORIGINS=http://localhost:3000
   ```

3. Web env (`apps/web/.env.local`):

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   API_PROXY_TARGET=http://localhost:8000
   ```

4. Apply migrations: `cd apps/api && alembic upgrade head` (runs automatically on API startup).
5. Sign up at `/login`; the first user to create an organization becomes its `owner`. Add teammates via `POST /orgs/{id}/members` (they must have signed up once so a `users` row exists).

## Vector knowledge base

Standard master documents (PDFs) are ingested into a vector store that powers semantic search in the Knowledge Base module — one document per standard (`ISO 37001:2025`, `ISO 9001:2026`, …).

Pipeline: PDF → clause sections → overlapping chunks (tagged with clause code + page) → embeddings → `knowledge_chunks` table. On Postgres the embeddings are stored as `pgvector` `VECTOR(768)` with an HNSW cosine index, and `GET /knowledge/search` retrieves via approximate nearest-neighbor (`<=>`) — Python cosine similarity remains the fallback for SQLite/dev. It falls back to keyword matching when embeddings aren't configured.

**Embeddings provider** — any OpenAI-compatible `/embeddings` endpoint via env vars (`EMBEDDING_BASE_URL`, `EMBEDDING_API_KEY`, `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS`). Local free option:

```bash
brew install ollama && brew services start ollama
ollama pull nomic-embed-text
ollama pull llama3.2:3b   # chat model for RAG answers
# API env: EMBEDDING_BASE_URL=http://localhost:11434/v1  EMBEDDING_API_KEY=ollama  EMBEDDING_MODEL=nomic-embed-text  EMBEDDING_DIMENSIONS=768  CHAT_MODEL=llama3.2:3b
```

**RAG (ask questions)** — `POST /knowledge/ask` retrieves the top-k chunks via pgvector and generates a grounded answer with clause/page citations through any OpenAI-compatible chat endpoint (`CHAT_MODEL`; defaults to the embedding endpoint). The Knowledge Base page has an "Ask the assistant" panel.

**Ingest a standard** (CLI or API):

```bash
cd apps/api && python -m app.ingest "/path/to/iso-9001.pdf" "ISO 9001:2026" "ISO 9001:2026 Quality Management Systems"
```

or `POST /knowledge/standards` (multipart: `file`, `standard_code`, `title`). Re-ingesting a `standard_code` replaces its chunks.

### Serverless deployment (Vercel + Supabase Edge Functions)

The knowledge endpoints also run as a Supabase Edge Function (`supabase/functions/knowledge`), so the web app works on Vercel with no FastAPI server. Vector search executes in Postgres via the `match_knowledge_chunks` RPC (pgvector HNSW); embeddings and chat completions call any OpenAI-compatible provider — no model runs on your infrastructure.

```bash
supabase link --project-ref czuksfwuamtvhtrwggla
supabase secrets set \
  EMBEDDING_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai \
  EMBEDDING_API_KEY=<gemini-api-key> \
  EMBEDDING_MODEL=gemini-embedding-001 \
  EMBEDDING_DIMENSIONS=768 \
  CHAT_BASE_URL=https://api.groq.com/openai/v1 \
  CHAT_API_KEY=<groq-api-key> \
  CHAT_MODEL=llama-3.3-70b-versatile
supabase functions deploy knowledge
```

Free-tier providers that work: **Google Gemini** embeddings (~1,500 req/day free; set `output_dimensionality`/dimensions to 768 or re-ingest after changing), **Groq** chat (Llama 3.3 70B free tier), or OpenAI (`text-embedding-3-small` + `gpt-4o-mini` — pennies at this scale). The web app calls the function automatically when `NEXT_PUBLIC_SUPABASE_*` is set, and falls back to the FastAPI `/knowledge/*` endpoints in local dev.

Ingest still runs locally/CI (`python -m app.ingest`) and writes straight to Supabase — chunking is plain text processing, no Ollama needed anywhere.

**Important:** embedding vectors are model-specific. If you switch providers (e.g. Ollama → Gemini), re-ingest every standard (`python -m app.ingest ...`) or search/ask results will be meaningless.

### Vercel production env vars

**API project** (`certivo-ten` → Settings → Environment Variables → Production):

```
DATABASE_URL=postgresql+psycopg://postgres.<ref>:<pwd>@aws-0-<region>.pooler.supabase.com:5432/postgres
SUPABASE_URL=https://<ref>.supabase.co
AUTH_REQUIRED=true
API_CORS_ORIGINS=https://<web-domain>
EMBEDDING_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
EMBEDDING_API_KEY=<gemini-key>
EMBEDDING_MODEL=gemini-embedding-001
EMBEDDING_DIMENSIONS=768
CHAT_MODEL=gemini-2.0-flash-lite
```

`RUN_STARTUP_MIGRATIONS` is **not required** — it now auto-disables on Vercel (`VERCEL` env is set automatically). Set it only to override. `SUPABASE_JWT_SECRET` is only needed for legacy HS256 projects; ES256 projects verify via JWKS.

**Web project** (`certivo-xvxk`):

```
API_PROXY_TARGET=https://<api-domain>.vercel.app   # no trailing slash
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable-key>
```

## Database migrations

Alembic owns the schema (`apps/api/alembic/`). On startup the API runs `alembic upgrade head`; databases created before Alembic was adopted are stamped at head automatically and missing tables are created via `create_all`. The legacy `supabase/migrations/*.sql` files remain for reference/manual Supabase setup.

```bash
cd apps/api
alembic revision --autogenerate -m "describe change"
alembic upgrade head
```
