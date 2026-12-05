from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "sqlite:///./data.db"
    api_cors_origins: str = "http://localhost:3000,http://localhost:3001"
    upload_dir: str = "./uploads"
    knowledge_base_pdf: str = "../../ISO 370012025ENGLISH.pdf"

    # Supabase Auth. When unset, the API runs in local dev mode: requests are
    # scoped to the org selected via X-Org-Id / X-Org-Slug headers (or the
    # first org) and a synthetic dev user is used.
    supabase_url: str = ""
    # Optional HS256 JWT secret for Supabase projects that have not migrated
    # to asymmetric signing keys. When empty, JWKS at
    # {supabase_url}/auth/v1/.well-known/jwks.json is used instead.
    supabase_jwt_secret: str = ""
    # Require a valid Supabase JWT on all non-public endpoints.
    auth_required: bool = False
    # Org used by the dev user when no X-Org-* header is supplied.
    dev_org_slug: str = ""

    # Embeddings for the vector knowledge base. Any OpenAI-compatible
    # /embeddings endpoint works (OpenAI, OpenRouter, Together, Ollama, etc.).
    # When unset, knowledge search falls back to keyword matching.
    embedding_base_url: str = "https://api.openai.com/v1"
    embedding_api_key: str = ""
    embedding_model: str = "text-embedding-3-small"
    embedding_dimensions: int = 1536

    # Chat model for RAG answers (OpenAI-compatible /chat/completions).
    # Defaults to the embeddings endpoint/model settings when unset.
    chat_base_url: str = ""
    chat_api_key: str = ""
    chat_model: str = "llama3.2:3b"

    # Run schema migrations + seeding on app startup. Disable on serverless
    # (Vercel etc.) where every cold start would repeat the full migration
    # suite — run `alembic upgrade head` once at deploy time instead.
    run_startup_migrations: bool = True

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_list(self) -> list[str]:
        return [item.strip() for item in self.api_cors_origins.split(",") if item.strip()]


settings = Settings()
