"""CLI: ingest a standard PDF into the vector knowledge base.

Usage:
    python -m app.ingest "ISO 370012025ENGLISH.pdf" "ISO 37001:2025" "ISO 37001:2025 Anti-Bribery Management Systems"
"""

from __future__ import annotations

import sys
from pathlib import Path

from app.database import SessionLocal
from app.knowledge_store import ingest_pdf


def main() -> None:
    if len(sys.argv) < 4:
        print(__doc__)
        sys.exit(1)
    pdf_path, standard_code, title = sys.argv[1], sys.argv[2], sys.argv[3]
    if not Path(pdf_path).exists():
        print(f"PDF not found: {pdf_path}")
        sys.exit(1)
    db = SessionLocal()
    try:
        doc = ingest_pdf(db, pdf_path, standard_code, title)
        print(f"Ingested {doc.standard_code}: {doc.chunk_count} chunks (status={doc.status})")
    finally:
        db.close()


if __name__ == "__main__":
    main()
