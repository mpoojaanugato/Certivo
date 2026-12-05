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


app.include_router(core_router)
app.include_router(knowledge_router)
app.include_router(module_router)
app.include_router(tenancy_router)
