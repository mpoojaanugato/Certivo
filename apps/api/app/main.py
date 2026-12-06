from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import auth
from app.config import settings
from app.database import (
    Base,
    SessionLocal,
    engine,
    migrate_audit_columns,
    migrate_audit_workpaper_columns,
    migrate_objective_columns,
    migrate_opportunity_columns,
    migrate_party_columns,
    migrate_policy_columns,
    migrate_risk_columns,
    migrate_traceability_columns,
    run_migrations,
)
from app.routers.core import router as core_router
from app.routers.knowledge import router as knowledge_router
from app.routers.modules import simple as module_router
from app.routers.tenancy import router as tenancy_router
from app.seed import seed_if_empty

app = FastAPI(
    title="ISO 37001:2025 ABMS API",
    version="0.1.0",
    description="Extensible FastAPI backend for document control and related ABMS modules.",
)

app.add_middleware(auth.AuthMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    if not settings.run_startup_migrations:
        return
    run_migrations()
    Base.metadata.create_all(bind=engine)
    migrate_policy_columns()
    migrate_objective_columns()
    migrate_party_columns()
    migrate_risk_columns()
    migrate_opportunity_columns()
    migrate_traceability_columns()
    migrate_audit_columns()
    migrate_audit_workpaper_columns()
    db = SessionLocal()
    try:
        seed_if_empty(db)
    finally:
        db.close()


@app.get("/health")
def health():
    return {"ok": True, "standard": "ISO 37001:2025"}


@app.get("/debug/env")
def debug_env():
    """Temporary deployment diagnostic — reports masked config and DB reachability."""
    from sqlalchemy import text

    db_url = settings.database_url
    masked = db_url
    if "://" in db_url:
        scheme, rest = db_url.split("://", 1)
        if "@" in rest:
            creds, hostpart = rest.rsplit("@", 1)
            user = creds.split(":", 1)[0]
            masked = f"{scheme}://{user}:***@{hostpart}"
    db_status = {}
    try:
        with engine.connect() as conn:
            db_status["ok"] = True
            db_status["dialect"] = engine.dialect.name
            db_status["users_count"] = conn.execute(text("select count(*) from users")).scalar()
    except Exception as exc:
        db_status["ok"] = False
        db_status["error"] = f"{type(exc).__name__}: {exc}"
    return {
        "database_url": masked,
        "supabase_url_set": bool(settings.supabase_url),
        "auth_required": settings.auth_required,
        "run_startup_migrations": settings.run_startup_migrations,
        "db": db_status,
    }


app.include_router(core_router)
app.include_router(knowledge_router)
app.include_router(module_router)
app.include_router(tenancy_router)
