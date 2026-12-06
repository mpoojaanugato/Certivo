"""Authentication and tenant resolution.

Every request passes through :class:`AuthMiddleware`, which resolves the
caller (Supabase Auth JWT, or a synthetic dev user when Supabase is not
configured) and the active organization (``X-Org-Id`` header, falling back to
the caller's first membership). The resolved ids are stored in context
variables so existing ``get_org(db)`` call sites stay tenant-scoped without
changes.
"""

from __future__ import annotations

from contextvars import ContextVar
from typing import Any, Optional

import jwt
from fastapi import Depends, HTTPException, Request
from jwt import PyJWKClient
from sqlalchemy.orm import Session
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp

from app.config import settings
from app.database import SessionLocal, get_db
from app.models import OrgMembership, Organization, User

_ctx_user_id: ContextVar[Optional[str]] = ContextVar("auth_user_id", default=None)
_ctx_user_email: ContextVar[Optional[str]] = ContextVar("auth_user_email", default=None)
_ctx_org_id: ContextVar[Optional[str]] = ContextVar("auth_org_id", default=None)
_ctx_role: ContextVar[Optional[str]] = ContextVar("auth_role", default=None)

DEV_USER_ID = "dev-local-user"
DEV_USER_EMAIL = "dev@localhost"

PUBLIC_PATHS = {
    "/health",
    "/debug/env",
    "/docs",
    "/openapi.json",
    "/redoc",
    "/favicon.ico",
}
PUBLIC_PREFIXES: tuple[str, ...] = ()

_jwks_client: Optional[PyJWKClient] = None


def _get_jwks_client() -> PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        _jwks_client = PyJWKClient(f"{settings.supabase_url}/auth/v1/.well-known/jwks.json")
    return _jwks_client


def verify_supabase_token(token: str) -> dict[str, Any]:
    """Verify a Supabase access token and return its claims.

    Supabase projects sign access tokens with either asymmetric keys
    (ES256/RS256/EdDSA, verified via JWKS) or the legacy HS256 JWT secret —
    the token header tells us which.
    """
    try:
        alg = jwt.get_unverified_header(token).get("alg", "")
        if alg == "HS256":
            if not settings.supabase_jwt_secret:
                raise HTTPException(
                    401,
                    "Token uses HS256 but SUPABASE_JWT_SECRET is not configured",
                )
            return jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                audience="authenticated",
            )
        signing_key = _get_jwks_client().get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256", "RS256", "EdDSA"],
            audience="authenticated",
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(401, f"Invalid token: {exc}") from exc


def _resolve_user(db: Session, claims: dict[str, Any]) -> User:
    user_id = claims.get("sub")
    if not user_id:
        raise HTTPException(401, "Token missing subject")
    user = db.get(User, user_id)
    if not user:
        email = claims.get("email") or f"{user_id}@users.local"
        user = User(id=user_id, email=email, full_name=claims.get("user_metadata", {}).get("full_name"))
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


def _resolve_org(db: Session, user: User, org_id_header: Optional[str], org_slug_header: Optional[str]) -> tuple[Organization, str]:
    """Pick the active org for the request and the caller's role in it."""
    is_dev = user.id == DEV_USER_ID
    memberships = db.query(OrgMembership).filter(OrgMembership.user_id == user.id).all()
    by_org = {m.org_id: m for m in memberships}

    def _ensure_dev_membership(org: Organization) -> Organization:
        if is_dev and org.id not in by_org:
            db.add(OrgMembership(org_id=org.id, user_id=user.id, role="owner"))
            db.commit()
        return org

    if org_id_header:
        org = db.get(Organization, org_id_header)
        membership = by_org.get(org_id_header)
        if org and (membership or is_dev):
            return _ensure_dev_membership(org), "owner" if is_dev else membership.role
        raise HTTPException(403, "Not a member of the requested organization")

    if org_slug_header:
        org = db.query(Organization).filter(Organization.slug == org_slug_header).first()
        if org and (org.id in by_org or is_dev):
            return _ensure_dev_membership(org), "owner" if is_dev else by_org[org.id].role
        raise HTTPException(403, "Not a member of the requested organization")

    if by_org:
        membership = memberships[0]
        org = db.get(Organization, membership.org_id)
        if org:
            return org, membership.role

    if not settings.auth_required:
        # Dev mode: fall back to the configured dev org (or the first org) and
        # grant the dev user owner access so local development keeps working.
        query = db.query(Organization)
        org = None
        if settings.dev_org_slug:
            org = query.filter(Organization.slug == settings.dev_org_slug).first()
        if not org:
            org = query.order_by(Organization.created_at.asc()).first()
        if org:
            membership = by_org.get(org.id)
            if not membership:
                membership = OrgMembership(org_id=org.id, user_id=user.id, role="owner")
                db.add(membership)
                db.commit()
            return org, "owner"

    raise HTTPException(403, "No organization membership")


def _resolve_dev(db: Session, request: Request) -> tuple[User, Organization, str]:
    user = db.get(User, DEV_USER_ID)
    if not user:
        user = User(id=DEV_USER_ID, email=DEV_USER_EMAIL, full_name="Local Dev")
        db.add(user)
        db.commit()
        db.refresh(user)
    org, role = _resolve_org(
        db,
        user,
        request.headers.get("x-org-id"),
        request.headers.get("x-org-slug"),
    )
    return user, org, role


class AuthMiddleware(BaseHTTPMiddleware):
    def __init__(self, app: ASGIApp):
        super().__init__(app)

    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        if path in PUBLIC_PATHS or path.startswith(PUBLIC_PREFIXES):
            return await call_next(request)
        if path.startswith(("/docs", "/openapi", "/redoc")):
            return await call_next(request)

        auth_header = request.headers.get("authorization", "")
        token = auth_header[7:].strip() if auth_header.lower().startswith("bearer ") else None

        from fastapi.responses import JSONResponse

        try:
            if token and settings.supabase_url:
                claims = verify_supabase_token(token)
                db = SessionLocal()
                try:
                    user = _resolve_user(db, claims)
                    org, role = _resolve_org(
                        db,
                        user,
                        request.headers.get("x-org-id"),
                        request.headers.get("x-org-slug"),
                    )
                finally:
                    db.close()
            elif settings.auth_required:
                return JSONResponse({"detail": "Missing bearer token"}, status_code=401)
            else:
                # Local dev mode: no Supabase configured (or auth not required) —
                # scope the request to a synthetic dev user and their org.
                db = SessionLocal()
                try:
                    user, org, role = _resolve_dev(db, request)
                finally:
                    db.close()
        except HTTPException as exc:
            return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)
        except Exception as exc:
            return JSONResponse(
                {"detail": f"Auth backend error: {type(exc).__name__}: {exc}"},
                status_code=500,
            )

        _ctx_user_id.set(user.id)
        _ctx_user_email.set(user.email)
        _ctx_org_id.set(org.id)
        _ctx_role.set(role)
        try:
            return await call_next(request)
        except Exception as exc:
            return JSONResponse(
                {"detail": f"Request error: {type(exc).__name__}: {exc}"},
                status_code=500,
            )


def current_user_id() -> Optional[str]:
    return _ctx_user_id.get()


def current_user_email() -> Optional[str]:
    return _ctx_user_email.get()


def current_org_id() -> Optional[str]:
    return _ctx_org_id.get()


def current_role() -> Optional[str]:
    return _ctx_role.get()


def get_current_user() -> dict[str, str]:
    user_id = _ctx_user_id.get()
    if not user_id:
        raise HTTPException(401, "Not authenticated")
    return {"id": user_id, "email": _ctx_user_email.get() or ""}


def get_current_org(db: Session = Depends(get_db)) -> Organization:
    org_id = _ctx_org_id.get()
    if org_id:
        org = db.get(Organization, org_id)
        if org:
            return org
    org = db.query(Organization).order_by(Organization.created_at.asc()).first()
    if not org:
        raise HTTPException(500, "No organization available")
    return org


def require_org_role(*roles: str):
    def checker() -> None:
        role = _ctx_role.get()
        if role not in roles:
            raise HTTPException(403, "Insufficient permissions")

    return checker
