from __future__ import annotations

import shutil
import tempfile
from functools import lru_cache
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session

from app import embeddings
from app.config import settings
from app.database import get_db
from app.knowledge_base import KnowledgeBase
from app.knowledge_store import answer_question, ingest_pdf, validate_clause, vector_search
from app.models import KnowledgeDocument
from app.schemas import (
    KnowledgeAskIn,
    KnowledgeAskOut,
    KnowledgeDocumentOut,
    KnowledgeSearchResult,
    KnowledgeValidationIn,
    KnowledgeValidationOut,
)

router = APIRouter(prefix="/knowledge", tags=["knowledge base"])

DEFAULT_STANDARD = "ISO 37001:2025"


@lru_cache(maxsize=8)
def get_knowledge_base(pdf_path: str) -> KnowledgeBase:
    return KnowledgeBase(pdf_path)


def _kb_for_standard(db: Session, standard_code: str) -> KnowledgeBase:
    doc = (
        db.query(KnowledgeDocument)
        .filter(KnowledgeDocument.standard_code == standard_code, KnowledgeDocument.status == "ready")
        .first()
    )
    if doc and doc.pdf_path and Path(doc.pdf_path).exists():
        return get_knowledge_base(doc.pdf_path)
    if standard_code == DEFAULT_STANDARD:
        return get_knowledge_base(settings.knowledge_base_pdf)
    raise HTTPException(404, f"No ingested document for standard {standard_code}")


@router.get("/standards", response_model=list[KnowledgeDocumentOut])
def list_standards(db: Session = Depends(get_db)):
    return db.query(KnowledgeDocument).order_by(KnowledgeDocument.standard_code).all()


@router.post("/standards", response_model=KnowledgeDocumentOut)
async def upload_standard(
    file: UploadFile = File(...),
    standard_code: str = Form(...),
    title: str = Form(...),
    db: Session = Depends(get_db),
):
    """Upload a standard's master PDF and ingest it into the vector store."""
    if not embeddings.embeddings_configured():
        raise HTTPException(503, "EMBEDDING_API_KEY is not configured on the API")
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Only PDF files are supported")

    suffix = Path(file.filename).suffix or ".pdf"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name
    try:
        doc = ingest_pdf(
            db,
            tmp_path,
            standard_code=standard_code.strip(),
            title=title.strip(),
            source_filename=file.filename,
            store_copy=True,
        )
    except Exception as exc:
        raise HTTPException(422, f"Ingestion failed: {exc}") from exc
    finally:
        Path(tmp_path).unlink(missing_ok=True)
    return doc


@router.get("/search", response_model=list[KnowledgeSearchResult])
def search_knowledge(
    query: str = Query(min_length=1),
    clause: Optional[str] = None,
    limit: int = Query(default=10, ge=1, le=50),
    standard: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """Semantic search over ingested standard documents. Falls back to the
    legacy keyword search against the bundled ISO 37001 PDF when embeddings
    are not configured or nothing has been ingested yet."""
    if embeddings.embeddings_configured():
        try:
            results = vector_search(db, query, standard_code=standard, clause_code=clause, limit=limit)
            if results:
                return results
        except Exception:
            pass  # fall through to keyword search
    try:
        kb = _kb_for_standard(db, standard or DEFAULT_STANDARD)
        return kb.search(query, clause, limit)
    except FileNotFoundError as exc:
        raise HTTPException(503, str(exc)) from exc


@router.post("/ask", response_model=KnowledgeAskOut)
def ask_knowledge(payload: KnowledgeAskIn, db: Session = Depends(get_db)):
    """RAG: answer a question grounded in the ingested standard excerpts."""
    if not embeddings.embeddings_configured():
        raise HTTPException(503, "EMBEDDING_API_KEY is not configured on the API")
    try:
        return answer_question(
            db,
            payload.query,
            standard_code=payload.standard,
            clause_code=payload.clause,
        )
    except Exception as exc:
        raise HTTPException(502, f"Answer generation failed: {exc}") from exc


@router.post("/validate", response_model=KnowledgeValidationOut)
def validate_knowledge(payload: KnowledgeValidationIn, standard: Optional[str] = None, db: Session = Depends(get_db)):
    try:
        return validate_clause(db, payload.clause_code, payload.details, standard_code=standard)
    except ValueError:
        pass  # no ingested chunks for this clause/standard — try the PDF parser
    try:
        kb = _kb_for_standard(db, standard or DEFAULT_STANDARD)
        return kb.validate(payload.clause_code, payload.details)
    except FileNotFoundError as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from exc
