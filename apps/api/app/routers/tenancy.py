from __future__ import annotations

import re
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import auth
from app.database import get_db
from app.models import IsoClause, OrgMembership, Organization, User
from app.schemas import (
    MeOut,
    MemberAddIn,
    MemberOut,
    OrgCreateIn,
    OrgUpdateIn,
    OrgWithRole,
)
from app.seed import CLAUSES, SEED_DOCS
from app.models import Document

router = APIRouter(tags=["tenancy"])


def _is_dev(user_id: str) -> bool:
    return user_id == auth.DEV_USER_ID


def _membership(db: Session, org_id: str, user_id: str) -> Optional[OrgMembership]:
    if _is_dev(user_id):
        # Dev mode: the local user implicitly owns every org.
        return OrgMembership(org_id=org_id, user_id=user_id, role="owner")
    return (
        db.query(OrgMembership)
        .filter(OrgMembership.org_id == org_id, OrgMembership.user_id == user_id)
        .first()
    )


def _require_role(db: Session, org_id: str, user_id: str, *roles: str) -> OrgMembership:
    membership = _membership(db, org_id, user_id)
    if not membership or membership.role not in roles:
        raise HTTPException(403, "Insufficient permissions")
    return membership


def _ensure_clauses(db: Session) -> None:
    if db.query(IsoClause).first():
        return
    for code, title, parent in CLAUSES:
        db.add(IsoClause(code=code, title=title, parent_code=parent))
    db.commit()


def _seed_sample_docs(db: Session, org: Organization) -> None:
    from datetime import date

    today = date.today()
    for doc_no, title, clause in SEED_DOCS:
        db.add(
            Document(
                org_id=org.id,
                doc_no=doc_no.replace("UC-DC", org.doc_prefix, 1),
                title=title,
                category="controlled",
                status="active",
                revision=1,
                clause_code=clause,
                effective_date=today,
            )
        )


def _orgs_for_user(db: Session, user_id: str) -> list[OrgWithRole]:
    if _is_dev(user_id):
        orgs = db.query(Organization).order_by(Organization.created_at.asc()).all()
        return [OrgWithRole(id=o.id, name=o.name, slug=o.slug, doc_prefix=o.doc_prefix, role="owner") for o in orgs]
    rows = (
        db.query(OrgMembership, Organization)
        .join(Organization, Organization.id == OrgMembership.org_id)
        .filter(OrgMembership.user_id == user_id)
        .all()
    )
    return [
        OrgWithRole(id=org.id, name=org.name, slug=org.slug, doc_prefix=org.doc_prefix, role=m.role)
        for m, org in rows
    ]


@router.get("/auth/me", response_model=MeOut)
def me(db: Session = Depends(get_db)):
    user = auth.get_current_user()
    orgs = _orgs_for_user(db, user["id"])
    return MeOut(
        user=user,
        orgs=orgs,
        active_org_id=auth.current_org_id(),
        role=auth.current_role(),
        auth_mode="dev" if _is_dev(user["id"]) else "supabase",
    )


@router.get("/orgs", response_model=list[OrgWithRole])
def list_orgs(db: Session = Depends(get_db)):
    user = auth.get_current_user()
    return _orgs_for_user(db, user["id"])


@router.post("/orgs", response_model=OrgWithRole)
def create_org(payload: OrgCreateIn, db: Session = Depends(get_db)):
    user = auth.get_current_user()
    slug = payload.slug or re.sub(r"[^a-z0-9]+", "-", payload.name.lower()).strip("-")
    if not slug:
        raise HTTPException(400, "Could not derive slug; provide one explicitly")
    if db.query(Organization).filter(Organization.slug == slug).first():
        raise HTTPException(409, "Organization slug already in use")

    prefix = payload.doc_prefix or slug[:2].upper().replace("-", "") + "-DC"
    org = Organization(name=payload.name, slug=slug, doc_prefix=prefix)
    db.add(org)
    db.flush()
    _ensure_clauses(db)
    if not _is_dev(user["id"]):
        db.add(OrgMembership(org_id=org.id, user_id=user["id"], role="owner"))
    if payload.seed_sample_data:
        _seed_sample_docs(db, org)
    db.commit()
    db.refresh(org)
    return OrgWithRole(id=org.id, name=org.name, slug=org.slug, doc_prefix=org.doc_prefix, role="owner")


@router.patch("/orgs/{org_id}", response_model=OrgWithRole)
def update_org(org_id: str, payload: OrgUpdateIn, db: Session = Depends(get_db)):
    user = auth.get_current_user()
    _require_role(db, org_id, user["id"], "owner", "admin")
    org = db.get(Organization, org_id)
    if not org:
        raise HTTPException(404, "Organization not found")
    if payload.name:
        org.name = payload.name
    if payload.doc_prefix:
        org.doc_prefix = payload.doc_prefix
    db.commit()
    db.refresh(org)
    membership = _membership(db, org_id, user["id"])
    return OrgWithRole(id=org.id, name=org.name, slug=org.slug, doc_prefix=org.doc_prefix, role=membership.role if membership else "member")


@router.get("/orgs/{org_id}/members", response_model=list[MemberOut])
def list_members(org_id: str, db: Session = Depends(get_db)):
    user = auth.get_current_user()
    _require_role(db, org_id, user["id"], "owner", "admin", "member")
    rows = (
        db.query(OrgMembership, User)
        .join(User, User.id == OrgMembership.user_id)
        .filter(OrgMembership.org_id == org_id)
        .all()
    )
    if _is_dev(user["id"]) and not rows:
        return []
    return [
        MemberOut(user_id=u.id, email=u.email, full_name=u.full_name, role=m.role, created_at=m.created_at)
        for m, u in rows
    ]


@router.post("/orgs/{org_id}/members", response_model=MemberOut)
def add_member(org_id: str, payload: MemberAddIn, db: Session = Depends(get_db)):
    user = auth.get_current_user()
    _require_role(db, org_id, user["id"], "owner", "admin")
    if db.get(Organization, org_id) is None:
        raise HTTPException(404, "Organization not found")
    role = payload.role if payload.role in ("owner", "admin", "member") else "member"
    target = db.query(User).filter(User.email == payload.email.lower()).first()
    if not target:
        raise HTTPException(404, "No user with that email yet — they must sign up first")
    if db.query(OrgMembership).filter_by(org_id=org_id, user_id=target.id).first():
        raise HTTPException(409, "User is already a member")
    membership = OrgMembership(org_id=org_id, user_id=target.id, role=role)
    db.add(membership)
    db.commit()
    db.refresh(membership)
    return MemberOut(user_id=target.id, email=target.email, full_name=target.full_name, role=role)


@router.delete("/orgs/{org_id}/members/{user_id}")
def remove_member(org_id: str, user_id: str, db: Session = Depends(get_db)):
    user = auth.get_current_user()
    _require_role(db, org_id, user["id"], "owner", "admin")
    if user_id == user["id"]:
        raise HTTPException(400, "You cannot remove yourself")
    membership = db.query(OrgMembership).filter_by(org_id=org_id, user_id=user_id).first()
    if not membership:
        raise HTTPException(404, "Membership not found")
    db.delete(membership)
    db.commit()
    return {"ok": True}
