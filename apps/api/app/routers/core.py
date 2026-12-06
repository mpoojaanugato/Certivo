from __future__ import annotations

from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import auth, standards
from app.database import get_db
from app.models import Document, IsoClause, Ncr, Organization, Procedure, StandardClause
from app.schemas import ClauseOut, DocumentIn, DocumentOut, NcrIn, NcrOut, OrganizationOut, ProcedureIn, ProcedureOut

router = APIRouter(tags=["core"])


def get_org(db: Session) -> Organization:
    org_id = auth.current_org_id()
    if org_id:
        org = db.get(Organization, org_id)
        if org:
            return org
    org = db.query(Organization).order_by(Organization.created_at.asc()).first()
    if not org:
        raise HTTPException(500, "Organization not seeded")
    return org


@router.get("/org", response_model=OrganizationOut)
def read_org(db: Session = Depends(get_db)):
    return get_org(db)


@router.get("/clauses", response_model=list[ClauseOut])
def list_clauses(standard: str = standards.DEFAULT_STANDARD, db: Session = Depends(get_db)):
    standards.ensure_standard_clauses(db)
    return (
        db.query(StandardClause)
        .filter(StandardClause.standard_code == standard)
        .order_by(StandardClause.code)
        .all()
    )


@router.get("/documents", response_model=list[DocumentOut])
def list_documents(q: Optional[str] = None, db: Session = Depends(get_db)):
    org = get_org(db)
    query = db.query(Document).filter(Document.org_id == org.id)
    if q:
        like = f"%{q}%"
        query = query.filter((Document.title.ilike(like)) | (Document.doc_no.ilike(like)))
    return query.order_by(Document.doc_no.asc()).all()


@router.post("/documents", response_model=DocumentOut)
def create_document(payload: DocumentIn, db: Session = Depends(get_db)):
    org = get_org(db)
    data = payload.model_dump()
    if not data.get("doc_no"):
        existing = db.query(Document).filter(Document.org_id == org.id).count()
        data["doc_no"] = f"{org.doc_prefix}-{existing + 1:03d}"
    row = Document(org_id=org.id, **data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/documents/{item_id}")
def delete_document(item_id: str, db: Session = Depends(get_db)):
    row = db.get(Document, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Not found")
    db.delete(row)
    db.commit()
    return {"ok": True}


@router.get("/procedures", response_model=list[ProcedureOut])
def list_procedures(q: Optional[str] = None, db: Session = Depends(get_db)):
    org = get_org(db)
    query = db.query(Procedure).filter(Procedure.org_id == org.id)
    if q:
        like = f"%{q}%"
        query = query.filter((Procedure.title.ilike(like)) | (Procedure.proc_no.ilike(like)))
    return query.order_by(Procedure.created_at.desc()).all()


@router.post("/procedures", response_model=ProcedureOut)
def create_procedure(payload: ProcedureIn, db: Session = Depends(get_db)):
    org = get_org(db)
    data = payload.model_dump()
    if not data.get("proc_no"):
        n = db.query(Procedure).filter(Procedure.org_id == org.id).count() + 1
        data["proc_no"] = f"ABP-{n:03d}"
    row = Procedure(org_id=org.id, **data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/procedures/{item_id}")
def delete_procedure(item_id: str, db: Session = Depends(get_db)):
    row = db.get(Procedure, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Not found")
    db.delete(row)
    db.commit()
    return {"ok": True}


@router.get("/ncrs", response_model=list[NcrOut])
def list_ncrs(db: Session = Depends(get_db)):
    org = get_org(db)
    return db.query(Ncr).filter(Ncr.org_id == org.id).order_by(Ncr.created_at.desc()).all()


@router.post("/ncrs", response_model=NcrOut)
def create_ncr(payload: NcrIn, db: Session = Depends(get_db)):
    org = get_org(db)
    data = payload.model_dump()
    n = db.query(Ncr).filter(Ncr.org_id == org.id).count() + 1
    if not data.get("date_issued"):
        data["date_issued"] = date.today()
    if not data.get("due_date"):
        data["due_date"] = data["date_issued"] + timedelta(days=data.get("days_to_close") or 14)
    row = Ncr(org_id=org.id, ncr_no=f"NCR-{n:04d}", **data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/ncrs/{item_id}")
def delete_ncr(item_id: str, db: Session = Depends(get_db)):
    row = db.get(Ncr, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Not found")
    db.delete(row)
    db.commit()
    return {"ok": True}
