"""Registry of supported management-system standards.

Each profile declares the clause tree used for dropdowns, audit scoping and
seed data. ``ensure_standard_clauses`` materializes the trees into the
``standard_clauses`` table (multi-standard aware, unlike the legacy
``iso_clauses`` table which only holds ISO 37001:2025).
"""

from __future__ import annotations

from typing import Optional

from sqlalchemy.orm import Session

from app.models import StandardClause
from app.seed import CLAUSES as ISO_37001_CLAUSES

DEFAULT_STANDARD = "ISO 37001:2025"

# (code, title) — parent is derived from the code prefix at seed time.
ISO_9001_CLAUSES: list[tuple[str, str]] = [
    ("4", "Context of the organization"),
    ("4.1", "Understanding the organization and its context"),
    ("4.2", "Understanding the needs and expectations of interested parties"),
    ("4.3", "Determining the scope of the quality management system"),
    ("4.4", "Quality management system"),
    ("5", "Leadership"),
    ("5.1", "Leadership and commitment"),
    ("5.1.1", "General"),
    ("5.1.2", "Customer focus"),
    ("5.2", "Quality policy"),
    ("5.3", "Roles, responsibilities and authorities"),
    ("6", "Planning"),
    ("6.1", "Actions to address risks and opportunities"),
    ("6.1.1", "Determining risks and opportunities"),
    ("6.1.2", "Actions to address risks"),
    ("6.1.3", "Actions to address opportunities"),
    ("6.2", "Quality objectives and planning to achieve them"),
    ("6.3", "Planning of changes"),
    ("7", "Support"),
    ("7.1", "Resources"),
    ("7.1.1", "General"),
    ("7.1.2", "People"),
    ("7.1.3", "Infrastructure"),
    ("7.1.4", "Environment for the operation of processes"),
    ("7.1.5", "Monitoring and measuring resources"),
    ("7.1.6", "Organizational knowledge"),
    ("7.2", "Competence"),
    ("7.3", "Awareness"),
    ("7.4", "Communication"),
    ("7.5", "Documented information"),
    ("7.5.1", "General"),
    ("7.5.2", "Creating and updating documented information"),
    ("7.5.3", "Control of documented information"),
    ("8", "Operation"),
    ("8.1", "Operational planning and control"),
    ("8.2", "Requirements for products and services"),
    ("8.2.1", "Customer communication"),
    ("8.2.2", "Determining requirements for products and services"),
    ("8.2.3", "Review of requirements for products and services"),
    ("8.2.4", "Changes to requirements for products and services"),
    ("8.3", "Design and development of products and services"),
    ("8.3.1", "General"),
    ("8.3.2", "Design and development planning"),
    ("8.3.3", "Design and development inputs"),
    ("8.3.4", "Design and development controls"),
    ("8.3.5", "Design and development outputs"),
    ("8.3.6", "Design and development changes"),
    ("8.4", "Control of externally provided processes, products and services"),
    ("8.4.1", "General"),
    ("8.4.2", "Type and extent of control"),
    ("8.4.3", "Information for external providers"),
    ("8.5", "Production and service provision"),
    ("8.5.1", "Control of production and service provision"),
    ("8.5.2", "Identification and traceability"),
    ("8.5.3", "Property belonging to customers or external providers"),
    ("8.5.4", "Preservation"),
    ("8.5.5", "Post-delivery activities"),
    ("8.5.6", "Control of changes"),
    ("8.6", "Release of products and services"),
    ("8.7", "Control of nonconforming outputs"),
    ("9", "Performance evaluation"),
    ("9.1", "Monitoring, measurement, analysis and evaluation"),
    ("9.1.1", "General"),
    ("9.1.2", "Customer satisfaction"),
    ("9.1.3", "Analysis and evaluation"),
    ("9.2", "Internal audit"),
    ("9.2.1", "General"),
    ("9.2.2", "Internal audit programme"),
    ("9.3", "Management review"),
    ("9.3.1", "General"),
    ("9.3.2", "Management review inputs"),
    ("9.3.3", "Management review results"),
    ("10", "Improvement"),
    ("10.1", "Continual improvement"),
    ("10.2", "Nonconformity and corrective action"),
]

STANDARD_PROFILES: dict[str, dict] = {
    "ISO 37001:2025": {
        "name": "Anti-Bribery Management",
        "clauses": ISO_37001_CLAUSES,  # (code, title, parent_code)
        "parented": True,
    },
    "ISO 9001:2026": {
        "name": "Quality Management",
        "clauses": ISO_9001_CLAUSES,  # (code, title) — parent derived
        "parented": False,
    },
}


def parent_for(code: str, known: set[str]) -> Optional[str]:
    """Nearest ancestor clause code (e.g. '8.2.3' -> '8.2' -> '8')."""
    parts = code.split(".")
    for depth in range(len(parts) - 1, 0, -1):
        candidate = ".".join(parts[:depth])
        if candidate in known:
            return candidate
    return None


def ensure_standard_clauses(db: Session) -> None:
    """Idempotently populate ``standard_clauses`` for every registered standard."""
    for standard_code, profile in STANDARD_PROFILES.items():
        existing = {
            row.code
            for row in db.query(StandardClause.code)
            .filter(StandardClause.standard_code == standard_code)
            .all()
        }
        if profile["parented"]:
            rows = [
                (code, title, parent)
                for code, title, parent in profile["clauses"]
                if code not in existing
            ]
        else:
            known = {code for code, _ in profile["clauses"]}
            rows = [
                (code, title, parent_for(code, known))
                for code, title in profile["clauses"]
                if code not in existing
            ]
        for code, title, parent in rows:
            db.add(
                StandardClause(
                    standard_code=standard_code,
                    code=code,
                    title=title,
                    parent_code=parent,
                )
            )
    db.commit()
