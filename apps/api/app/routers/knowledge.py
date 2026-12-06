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
from app.knowledge_store import (
    answer_question,
    ingest_pdf,
    keyword_search,
    validate_clause,
    vector_search,
)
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
    """Upload a standard's master PDF and ingest it into the knowledge store.

    Embeddings are optional: without an embeddings provider the chunks are
    stored with NULL vectors and remain searchable via keyword/full-text
    search (semantic search activates automatically once a key is added and
    the standard is re-ingested).
    """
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
    """Search ingested standard chunks — semantic (vector) when an embeddings
    provider is configured, keyword/full-text otherwise — then the legacy
    keyword search against the bundled standard PDF as a last resort."""
    results: list = []
    if embeddings.embeddings_configured():
        try:
            results = vector_search(
                db, query, standard_code=standard, clause_code=clause, limit=limit
            )
        except Exception:
            results = []
    if not results:
        try:
            results = keyword_search(
                db, query, standard_code=standard, clause_code=clause, limit=limit
            )
        except Exception:
            results = []
    if results:
        return results
    try:
        kb = _kb_for_standard(db, standard or DEFAULT_STANDARD)
        return kb.search(query, clause, limit)
    except (FileNotFoundError, HTTPException):
        # No source PDF is deployed on serverless and no chunk matched —
        # an empty result set is more useful than a 503.
        return []


@router.post("/ask", response_model=KnowledgeAskOut)
def ask_knowledge(payload: KnowledgeAskIn, db: Session = Depends(get_db)):
    """Answer a question grounded in the ingested standard excerpts.

    Works without any model: keyword retrieval plus extractive excerpts.
    With an embeddings + chat provider configured it becomes full RAG.
    """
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
        raise HTTPException(
            404, f"No ingested content available for clause {payload.clause_code}"
        ) from exc
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from exc
