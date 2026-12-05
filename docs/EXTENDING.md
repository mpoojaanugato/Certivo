# How to add a module

1. Add an entry to `packages/modules/index.ts` and `apps/web/lib/catalog.ts` (keep them in sync).
2. Add SQLAlchemy model + Pydantic schemas.
3. Add FastAPI routes under `/v1/...` in `apps/api/app/routers/modules.py`.
4. Add a page in `apps/web/app/(modules)/<id>/page.tsx`.
5. Add a table in `supabase/migrations` when you promote the prototype to Postgres.

Do not put module business logic inside `Sidebar` or `AppShell`.
