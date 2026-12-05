from __future__ import annotations

from functools import lru_cache
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.config import settings
from app.knowledge_base import KnowledgeBase
from app.schemas import KnowledgeSearchResult, KnowledgeValidationIn, KnowledgeValidationOut

router = APIRouter(prefix="/knowledge", tags=["knowledge base"])


@lru_cache(maxsize=1)
def get_knowledge_base() -> KnowledgeBase:
    return KnowledgeBase(settings.knowledge_base_pdf)


@router.get("/search", response_model=list[KnowledgeSearchResult])
def search_knowledge(query: str = Query(min_length=1), clause: Optional[str] = None, limit: int = Query(default=10, ge=1, le=50)):
    try:
        return get_knowledge_base().search(query, clause, limit)
    except FileNotFoundError as exc:
        raise HTTPException(503, str(exc)) from exc


@router.post("/validate", response_model=KnowledgeValidationOut)
def validate_knowledge(payload: KnowledgeValidationIn):
    try:
        return get_knowledge_base().validate(payload.clause_code, payload.details)
    except FileNotFoundError as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from exc