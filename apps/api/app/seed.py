from __future__ import annotations

from datetime import date

from sqlalchemy.orm import Session

from app.models import (
    Document,
    IsoClause,
    Organization,
)

CLAUSES = [
    ("4", "Context of the organization", None),
    ("4.1", "Understanding the organization and its context", "4"),
    ("4.2", "Understanding the needs and expectations of stakeholders", "4"),
    ("4.3", "Determining the scope of the ABMS", "4"),
    ("4.4", "Anti-bribery management system", "4"),
    ("4.5", "Bribery risk assessment", "4"),
    ("5", "Leadership", None),
    ("5.1", "Leadership and commitment", "5"),
    ("5.1.1", "Governing body", "5.1"),
    ("5.1.2", "Top management", "5.1"),
    ("5.1.3", "Anti-bribery culture", "5.1"),
    ("5.2", "Anti-bribery policy", "5"),
    ("5.3", "Roles, responsibilities and authorities", "5"),
    ("6", "Planning", None),
    ("6.1", "Actions to address risks and opportunities", "6"),
    ("6.2", "Anti-bribery objectives and planning", "6"),
    ("7", "Support", None),
    ("7.1", "Resources", "7"),
    ("7.2", "Competence", "7"),
    ("7.2.1", "General competence", "7.2"),
    ("7.2.2", "Employment process", "7.2"),
    ("7.3", "Awareness and training", "7"),
    ("7.4", "Communication", "7"),
    ("7.5", "Documented information", "7"),
    ("7.5.1", "General documented information", "7.5"),
    ("7.5.2", "Creating and updating", "7.5"),
    ("7.5.3", "Control of documented information", "7.5"),
    ("8", "Operation", None),
    ("8.1", "Operational planning and control", "8"),
    ("8.2", "Due diligence", "8"),
    ("8.3", "Financial controls", "8"),
    ("8.4", "Non-financial controls", "8"),
    ("8.5", "Controlled organizations and business associates", "8"),
    ("8.6", "Anti-bribery commitments", "8"),
    ("8.7", "Gifts, hospitality, donations and similar benefits", "8"),
    ("8.8", "Managing inadequacy of anti-bribery controls", "8"),
    ("8.9", "Raising concerns", "8"),
    ("8.10", "Investigating and dealing with bribery", "8"),
    ("9", "Performance evaluation", None),
    ("9.1", "Monitoring, measurement, analysis and evaluation", "9"),
    ("9.2", "Internal audit", "9"),
    ("9.3", "Management review", "9"),
    ("10", "Improvement", None),
    ("10.1", "Continual improvement", "10"),
    ("10.2", "Nonconformity and corrective action", "10"),
]

SEED_DOCS = [
    ("UC-DC-002", "Anti-Bribery Objectives & Targets", "6.2"),
    ("UC-DC-004", "Interested Parties & Issues List", "4.2"),
    ("UC-DC-005", "Bribery Risk Management Register", "4.5"),
    ("UC-DC-006", "Opportunity Management Register", "6.1"),
    ("UC-DC-007", "Gifts, Hospitality & Donations Register", "8.7"),
    ("UC-DC-008", "Approved Business Associates List", "8.5"),
    ("UC-DC-012", "Internal Audit Programme", "9.2"),
    ("UC-DC-014", "Management Review Procedure", "9.3"),
]


def seed_if_empty(db: Session) -> None:
    if db.query(Organization).first():
        return

    org = Organization(name="Uno Corp", slug="uno-corp", doc_prefix="UC-DC")
    db.add(org)
    db.flush()

    for code, title, parent in CLAUSES:
        db.add(IsoClause(code=code, title=title, parent_code=parent))
    db.flush()

    today = date(2026, 9, 12)
    for doc_no, title, clause in SEED_DOCS:
        db.add(
            Document(
                org_id=org.id,
                doc_no=doc_no,
                title=title,
                category="controlled",
                status="active",
                revision=1,
                clause_code=clause,
                effective_date=today,
            )
        )
    db.commit()
