"""Ingest standard master documents (PDFs) into the vector knowledge base.

Pipeline: PDF -> clause sections (reuses the knowledge-base parser) ->
text chunks tagged with clause/page -> embeddings -> ``knowledge_chunks``.
"""

from __future__ import annotations

import re
import shutil
import uuid
from pathlib import Path
from typing import Optional

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app import embeddings, standards
from app.config import settings
from app.knowledge_base import ClauseSection, KnowledgeBase, extract_clause_sections
from app.models import KnowledgeChunk, KnowledgeDocument, StandardClause

CHUNK_SIZE = 1400
CHUNK_OVERLAP = 200

_SENTENCE = re.compile(r"(?<=[.;])\s+")

# Requirement lead-ins the parser sometimes tags as headings (e.g. OCR'd PDFs
# where "5.2.1 Top management shall establish..." is a numbered requirement,
# not a clause). Excluded from the clause tree.
_SENTENCE_TITLE = re.compile(
    r"^(?:The organization|Documented information|When |be |a\)|An |If |The )",
    re.IGNORECASE,
)


def _chunk_section(section: ClauseSection) -> list[str]:
    """Split a clause section's text into overlapping chunks."""
    sentences = [s.strip() for s in _SENTENCE.split(section.text) if s.strip()]
    chunks: list[str] = []
    current = ""
    for sentence in sentences:
        if len(current) + len(sentence) + 1 > CHUNK_SIZE and current:
            chunks.append(current.strip())
            # overlap: keep the tail of the previous chunk
            current = (current[-CHUNK_OVERLAP:] + " " + sentence).strip()
        else:
            current = f"{current} {sentence}".strip()
    if current:
        chunks.append(current.strip())
    return chunks


def _sync_standard_clauses(db: Session, standard_code: str, sections: list[ClauseSection]) -> None:
    """Upsert clause-tree rows derived from the ingested sections so
    ``/clauses?standard=`` reflects the actual standard text."""
    codes = {s.code for s in sections}
    existing = {
        row.code
        for row in db.query(StandardClause.code)
        .filter(StandardClause.standard_code == standard_code)
        .all()
    }
    seen = set()
    for section in sections:
        if section.code in seen or _SENTENCE_TITLE.match(section.title):
            continue
        seen.add(section.code)
        if section.code in existing:
            continue
        db.add(
            StandardClause(
                standard_code=standard_code,
                code=section.code,
                title=section.title[:200],
                parent_code=standards.parent_for(section.code, codes | existing),
            )
        )
    db.flush()


def ingest_pdf(
    db: Session,
    pdf_path: str,
    standard_code: str,
    title: str,
    source_filename: Optional[str] = None,
    store_copy: bool = False,
) -> KnowledgeDocument:
    """Parse, chunk, embed and store a standard document. Replaces any
    existing document with the same ``standard_code``."""
    sections = extract_clause_sections(pdf_path)
    if not sections:
        raise ValueError("No clause sections found — is this a recognized ISO-style PDF?")

    _sync_standard_clauses(db, standard_code, sections)

    existing = db.query(KnowledgeDocument).filter_by(standard_code=standard_code).first()
    doc_id = existing.id if existing else str(uuid.uuid4())
    if existing:
        db.query(KnowledgeChunk).filter_by(document_id=doc_id).delete()
        db.delete(existing)
        db.flush()

    # Persist a copy of the PDF for clause-level validation lookups.
    stored_path: Optional[str] = None
    kb_dir = Path(settings.upload_dir) / "kb"
    kb_dir.mkdir(parents=True, exist_ok=True)
    if store_copy:
        dest = kb_dir / f"{doc_id}.pdf"
        shutil.copyfile(pdf_path, dest)
        stored_path = str(dest)
    else:
        stored_path = str(Path(pdf_path).resolve())

    doc = KnowledgeDocument(
        id=doc_id,
        standard_code=standard_code,
        title=title,
        source_filename=source_filename or Path(pdf_path).name,
        pdf_path=stored_path,
        status="processing",
    )
    db.add(doc)
    db.flush()

    pieces: list[tuple[ClauseSection, str]] = []
    for section in sections:
        for content in _chunk_section(section):
            pieces.append((section, content))

    # Parent-clause aggregate chunks: one overview chunk-set per top-level
    # clause (4–10) so broad queries ("what does Clause 8 cover?") retrieve a
    # condensed view instead of only leaf-level fragments. Tagged with the
    # parent clause code — distinguishable from leaf chunks (no dot).
    families: dict[str, list[ClauseSection]] = {}
    for section in sections:
        family = section.code.split(".")[0]
        if family and family[0].isdigit():
            families.setdefault(family, []).append(section)
    for family, members in families.items():
        if len(members) < 2:
            continue
        title = next((m.title for m in members if m.code == family), members[0].title)
        aggregate = ClauseSection(
            code=family,
            title=title,
            page=members[0].page,
            text="\n\n".join(m.text for m in members if m.text.strip()),
        )
        for content in _chunk_section(aggregate):
            pieces.append((aggregate, content))

    rows: list[KnowledgeChunk] = []
    for i, (section, content) in enumerate(pieces):
        rows.append(
            KnowledgeChunk(
                document_id=doc.id,
                standard_code=standard_code,
                clause_code=section.code,
                clause_title=section.title,
                page=section.page,
                chunk_index=i,
                content=content,
            )
        )

    if embeddings.embeddings_configured():
        vectors = embeddings.embed_texts([content for _, content in pieces])
        for row, vector in zip(rows, vectors):
            row.embedding = vector
    # else: chunks are stored with embedding=NULL and remain searchable via
    # keyword/full-text search (see keyword_search).

    db.add_all(rows)
    doc.chunk_count = len(rows)
    doc.status = "ready"
    db.commit()
    db.refresh(doc)
    return doc


def _to_vector_literal(vec: list[float]) -> str:
    return "[" + ",".join(repr(float(v)) for v in vec) + "]"


def vector_search(
    db: Session,
    query: str,
    standard_code: Optional[str] = None,
    clause_code: Optional[str] = None,
    limit: int = 10,
) -> list[dict]:
    """Semantic search over ingested standard chunks.

    On Postgres this uses the pgvector HNSW index (``<=>`` cosine distance);
    elsewhere it falls back to in-Python cosine similarity.

    Unfiltered searches are diversified across top-level clauses so one
    clause can't fill the whole top-k; clause-scoped searches return the
    best matches within that clause unchanged.
    """
    if not embeddings.embeddings_configured():
        return keyword_search(db, query, standard_code, clause_code, limit)
    fetch_limit = limit if clause_code else limit * 5
    if db.get_bind().dialect.name == "postgresql":
        results = _vector_search_pgvector(db, query, standard_code, clause_code, fetch_limit)
    else:
        results = _vector_search_python(db, query, standard_code, clause_code, fetch_limit)
    if clause_code:
        return results[:limit]
    return _diversify_by_clause(results, limit)


def _chunk_dict(c: KnowledgeChunk, score: float) -> dict:
    return {
        "standard_code": c.standard_code,
        "clause_code": c.clause_code,
        "title": c.clause_title or "",
        "page": c.page,
        "excerpt": c.content[:600],
        "score": round(score, 4),
    }


def keyword_search(
    db: Session,
    query: str,
    standard_code: Optional[str] = None,
    clause_code: Optional[str] = None,
    limit: int = 10,
) -> list[dict]:
    """Lexical search over chunk content — works with or without embeddings.

    Postgres uses ``to_tsvector``/``ts_rank`` full-text search; other
    dialects (SQLite dev) fall back to term-frequency scoring in Python.
    """
    if not query.strip():
        return []

    fetch_limit = limit if clause_code else limit * 5
    if db.get_bind().dialect.name == "postgresql":
        ts_query = func.plainto_tsquery("english", query)
        rank = func.ts_rank(func.to_tsvector("english", KnowledgeChunk.content), ts_query)
        stmt = (
            db.query(KnowledgeChunk, rank.label("rank"))
            .filter(func.to_tsvector("english", KnowledgeChunk.content).op("@@")(ts_query))
        )
        if standard_code:
            stmt = stmt.filter(KnowledgeChunk.standard_code == standard_code)
        if clause_code:
            clause = clause_code.strip().lstrip("§")
            stmt = stmt.filter(
                or_(
                    KnowledgeChunk.clause_code == clause,
                    KnowledgeChunk.clause_code.like(f"{clause}.%"),
                )
            )
        rows = stmt.order_by(rank.desc()).limit(fetch_limit).all()
        results = [_chunk_dict(c, float(r)) for c, r in rows]
    else:
        terms = [t for t in re.findall(r"[a-z0-9]+", query.lower()) if len(t) > 2]
        q = db.query(KnowledgeChunk)
        if standard_code:
            q = q.filter(KnowledgeChunk.standard_code == standard_code)
        chunks = q.all()
        if clause_code:
            clause = clause_code.strip().lstrip("§")
            chunks = [
                c
                for c in chunks
                if c.clause_code == clause or (c.clause_code or "").startswith(clause + ".")
            ]
        scored = []
        for c in chunks:
            text = (c.content or "").lower()
            clause_text = (c.clause_code or "").lower() + " " + (c.clause_title or "").lower()
            hits = sum(text.count(t) for t in terms) + 3 * sum(clause_text.count(t) for t in terms)
            if hits:
                scored.append((hits, c))
        scored.sort(key=lambda item: item[0], reverse=True)
        results = [_chunk_dict(c, s) for s, c in scored[:fetch_limit]]

    if clause_code:
        return results[:limit]
    return _diversify_by_clause(results, limit)[:limit]


def _diversify_by_clause(results: list[dict], limit: int) -> list[dict]:
    """Cap hits per top-level clause family so related clauses get
    representation in the top-k."""
    max_per_clause = max(2, -(-limit // 3))
    counts: dict[str, int] = {}
    out: list[dict] = []
    for r in results:
        family = (r.get("clause_code") or "").split(".")[0] or "_"
        if counts.get(family, 0) >= max_per_clause:
            continue
        counts[family] = counts.get(family, 0) + 1
        out.append(r)
        if len(out) >= limit:
            break
    return out


def _vector_search_pgvector(
    db: Session,
    query: str,
    standard_code: Optional[str],
    clause_code: Optional[str],
    limit: int,
) -> list[dict]:
    from sqlalchemy import text as sql_text

    q = db.query(KnowledgeChunk)
    if standard_code:
        q = q.filter(KnowledgeChunk.standard_code == standard_code)
    if not q.first():
        return []

    query_vec = _to_vector_literal(embeddings.embed_query(query))
    clause = (clause_code or "").strip().lstrip("§") or None

    conditions = ["embedding IS NOT NULL"]
    params: dict = {"qvec": query_vec, "limit": limit}
    if standard_code:
        conditions.append("standard_code = :std")
        params["std"] = standard_code
    if clause:
        conditions.append("(clause_code = :clause OR clause_code LIKE :clause_prefix)")
        params["clause"] = clause
        params["clause_prefix"] = f"{clause}.%"
    where = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    sql = f"""
        SELECT standard_code, clause_code, clause_title, page, content,
               embedding <=> CAST(:qvec AS vector) AS distance
        FROM knowledge_chunks
        {where}
        ORDER BY embedding <=> CAST(:qvec AS vector)
        LIMIT :limit
    """
    rows = db.execute(sql_text(sql), params).fetchall()
    return [
        {
            "standard_code": r.standard_code,
            "clause_code": r.clause_code,
            "title": r.clause_title or "",
            "page": r.page,
            "excerpt": r.content[:600],
            "score": round(1.0 - float(r.distance), 4),
        }
        for r in rows
    ]


def _vector_search_python(
    db: Session,
    query: str,
    standard_code: Optional[str],
    clause_code: Optional[str],
    limit: int,
) -> list[dict]:
    q = db.query(KnowledgeChunk)
    if standard_code:
        q = q.filter(KnowledgeChunk.standard_code == standard_code)
    chunks = q.all()
    if not chunks:
        return []

    if clause_code:
        clause = clause_code.strip().lstrip("§")
        chunks = [
            c
            for c in chunks
            if c.clause_code == clause or (c.clause_code or "").startswith(clause + ".")
        ]

    query_vec = embeddings.embed_query(query)
    scored = sorted(
        (
            (embeddings.cosine_similarity(query_vec, _to_list(c.embedding)), c)
            for c in chunks
            if c.embedding is not None
        ),
        key=lambda item: item[0],
        reverse=True,
    )
    return [
        {
            "standard_code": c.standard_code,
            "clause_code": c.clause_code,
            "title": c.clause_title or "",
            "page": c.page,
            "excerpt": c.content[:600],
            "score": round(sim, 4),
        }
        for sim, c in scored[:limit]
        if sim > 0
    ]


def validate_clause(
    db: Session,
    clause_code: str,
    details: str,
    standard_code: Optional[str] = None,
) -> dict:
    """Keyword-coverage validation against ingested chunks (no PDF needed —
    works on serverless where the source PDF isn't deployed)."""
    clause = clause_code.strip().lstrip("§")
    q = db.query(KnowledgeChunk).filter(
        or_(
            KnowledgeChunk.clause_code == clause,
            KnowledgeChunk.clause_code.like(f"{clause}.%"),
        )
    )
    if standard_code:
        q = q.filter(KnowledgeChunk.standard_code == standard_code)
    chunks = q.order_by(KnowledgeChunk.chunk_index).limit(300).all()
    if not chunks:
        raise ValueError(f"Clause {clause_code} was not found in the ingested standards")

    source = " ".join(c.content for c in chunks)
    reqs = KnowledgeBase._requirements(source)
    detail_terms = KnowledgeBase._terms(details)
    checks = []
    for requirement in reqs:
        req_terms = [t for t in KnowledgeBase._terms(requirement) if len(t) > 3]
        matched = sorted(t for t in req_terms if t in detail_terms)
        ratio = len(matched) / max(1, len(req_terms))
        checks.append(
            {
                "requirement": requirement,
                "status": "covered" if ratio >= 0.45 else "missing_or_incomplete",
                "matched_terms": matched[:8],
            }
        )
    missing = sum(c["status"] != "covered" for c in checks)
    return {
        "clause_code": clause_code,
        "title": chunks[0].clause_title or "",
        "result": "incomplete" if missing else "no_obvious_gaps",
        "summary": (
            f"{missing} of {len(checks)} extracted requirement(s) need more evidence."
            if checks
            else "No normative requirement sentence was extracted for this section."
        ),
        "requirements": checks,
        "pages": sorted({c.page for c in chunks if c.page is not None}),
        "limitation": "This is a text and keyword comparison against the ingested standard excerpts, not a certification or legal conformity assessment.",
    }


def _to_list(embedding) -> list[float]:
    if embedding is None:
        return []
    if isinstance(embedding, (list, tuple)):
        return [float(v) for v in embedding]
    # numpy array from pgvector result processor
    return [float(v) for v in embedding]


def answer_question(
    db: Session,
    query: str,
    standard_code: Optional[str] = None,
    clause_code: Optional[str] = None,
    top_k: int = 6,
) -> dict:
    """Answer a question grounded in ingested standard chunks.

    Retrieval uses vector search when an embeddings provider is configured,
    keyword/full-text search otherwise. When no chat model is available the
    answer degrades to the top matching excerpts with citations.
    """
    if embeddings.embeddings_configured():
        try:
            chunks = vector_search(
                db, query, standard_code=standard_code, clause_code=clause_code, limit=top_k
            )
        except Exception:
            chunks = keyword_search(
                db, query, standard_code=standard_code, clause_code=clause_code, limit=top_k
            )
    else:
        chunks = keyword_search(
            db, query, standard_code=standard_code, clause_code=clause_code, limit=top_k
        )
    if not chunks:
        return {
            "answer": "No relevant excerpts were found in the ingested standards for this question.",
            "sources": [],
            "model": "none",
        }

    sources = [
        {
            "standard_code": c.get("standard_code"),
            "clause_code": c.get("clause_code"),
            "title": c.get("title") or "",
            "page": c.get("page"),
            "score": c.get("score", 0),
        }
        for c in chunks
    ]

    context = "\n\n".join(
        f"[Excerpt {i + 1} — {c.get('standard_code') or ''} §{c['clause_code']} {c['title']} (page {c['page']})]\n{c['excerpt']}"
        for i, c in enumerate(chunks)
    )
    messages = [
        {
            "role": "system",
            "content": (
                "You are an expert assistant on management-system standards "
                "(ISO 37001 anti-bribery, ISO 9001 quality, ISO 27001 information security, and related standards). "
                "Answer the user's question using ONLY the provided standard excerpts. "
                "Cite the clause code and page for every claim (e.g. '§8.2, p. 14'). "
                "If the excerpts do not cover the question, say so explicitly. "
                "This is informational guidance, not certification or legal advice."
            ),
        },
        {
            "role": "user",
            "content": f"Standard excerpts:\n\n{context}\n\nQuestion: {query}",
        },
    ]
    try:
        answer = embeddings.chat_completion(messages)
        model = settings.chat_model
    except Exception:
        # No chat model configured/reachable — return the excerpts themselves.
        answer = (
            "No AI model is configured, so here are the most relevant excerpts "
            "from the ingested standards:\n\n"
            + context
        )
        model = "extractive"
    return {
        "answer": answer,
        "sources": sources,
        "model": model,
    }
