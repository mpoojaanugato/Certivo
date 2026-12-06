from __future__ import annotations

from typing import Any, Callable, Optional, Type

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app import auth
from app.database import get_db
from app.models import Organization


def _org_id(db: Session) -> str:
    org = auth.get_current_org(db)
    return org.id


def crud_router(
    *,
    prefix: str,
    tags: list[str],
    model: Type[Any],
    schema_in: Type[BaseModel],
    schema_out: Type[BaseModel],
    org_scoped: bool = True,
    before_create: Optional[Callable[[dict, Session, str], dict]] = None,
) -> APIRouter:
    router = APIRouter(prefix=prefix, tags=tags)

    @router.get("", response_model=list[schema_out])
    def list_items(standard: Optional[str] = None, db: Session = Depends(get_db)):
        q = db.query(model)
        if org_scoped:
            q = q.filter(model.org_id == _org_id(db))
        if standard and hasattr(model, "standard_code"):
            q = q.filter(model.standard_code == standard)
        return q.order_by(model.created_at.desc()).all()

    @router.post("", response_model=schema_out)
    def create_item(payload: schema_in, db: Session = Depends(get_db)):
        data = payload.model_dump()
        org_id = _org_id(db) if org_scoped else ""
        if org_scoped:
            data["org_id"] = org_id
        if before_create:
            data = before_create(data, db, org_id)
        row = model(**data)
        db.add(row)
        db.commit()
        db.refresh(row)
        return row

    @router.delete("/{item_id}")
    def delete_item(item_id: str, db: Session = Depends(get_db)):
        row = db.get(model, item_id)
        if not row or (org_scoped and getattr(row, "org_id", None) != _org_id(db)):
            raise HTTPException(404, "Not found")
        db.delete(row)
        db.commit()
        return {"ok": True}

    return router
