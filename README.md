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
   DATABASE_URL=postgresql+psycopg://postgres:YOUR_PASSWORD@db.YOUR_PROJECT.supabase.co:5432/postgres
   SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   AUTH_REQUIRED=true
   # SUPABASE_JWT_SECRET=...   # only if the project still uses legacy HS256 keys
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

## Database migrations

Alembic owns the schema (`apps/api/alembic/`). On startup the API runs `alembic upgrade head`; databases created before Alembic was adopted are stamped at head automatically and missing tables are created via `create_all`. The legacy `supabase/migrations/*.sql` files remain for reference/manual Supabase setup.

```bash
cd apps/api
alembic revision --autogenerate -m "describe change"
alembic upgrade head
```
