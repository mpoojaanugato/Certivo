from pathlib import Path

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings

connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args, future=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def migrate_policy_columns() -> None:
    """Add policy fields to prototype databases created before the policy upgrade."""
    columns = {
        "policy_number": "VARCHAR",
        "version": "VARCHAR",
        "effective_date": "DATE",
        "review_date": "DATE",
        "owner": "VARCHAR",
        "approver": "VARCHAR",
        "approval_date": "DATE",
        "attached_document": "VARCHAR",
        "related_objectives": "JSON",
        "related_risks": "JSON",
        "related_controls": "JSON",
        "communicated_to": "JSON",
        "communication_methods": "JSON",
        "communicated_date": "DATE",
    }
    existing = {column["name"] for column in inspect(engine).get_columns("policies")}
    with engine.begin() as connection:
        for name, data_type in columns.items():
            if name not in existing:
                connection.execute(text(f"ALTER TABLE policies ADD COLUMN {name} {data_type}"))
        for name in ("related_objectives", "related_risks", "related_controls", "communicated_to", "communication_methods"):
            connection.execute(text(f"UPDATE policies SET {name} = '[]' WHERE {name} IS NULL"))


def migrate_objective_columns() -> None:
    columns = {
        "objective_code": "VARCHAR", "baseline": "NUMERIC", "target_value": "NUMERIC", "unit": "VARCHAR",
        "measurement_method": "TEXT", "start_date": "DATE", "review_frequency": "VARCHAR", "current_value": "NUMERIC",
        "comments": "TEXT", "evidence": "VARCHAR", "related_risks": "JSON", "related_opportunities": "JSON", "related_controls": "JSON",
    }
    existing = {column["name"] for column in inspect(engine).get_columns("objectives")}
    with engine.begin() as connection:
        for name, data_type in columns.items():
            if name not in existing:
                connection.execute(text(f"ALTER TABLE objectives ADD COLUMN {name} {data_type}"))
        for name in ("related_risks", "related_opportunities", "related_controls"):
            connection.execute(text(f"UPDATE objectives SET {name} = '[]' WHERE {name} IS NULL"))


def migrate_party_columns() -> None:
    columns = {
        "category": "VARCHAR", "internal_external": "VARCHAR", "expectations": "TEXT", "applicable_requirements": "TEXT",
        "abms_relevance": "VARCHAR", "influence": "VARCHAR", "risk_relevance": "VARCHAR", "monitoring_method": "TEXT",
        "review_frequency": "VARCHAR", "owner": "VARCHAR", "evidence": "VARCHAR", "last_review": "DATE", "next_review": "DATE",
        "related_issue_ids": "JSON",
    }
    existing = {column["name"] for column in inspect(engine).get_columns("interested_parties")}
    with engine.begin() as connection:
        for name, data_type in columns.items():
            if name not in existing:
                connection.execute(text(f"ALTER TABLE interested_parties ADD COLUMN {name} {data_type}"))
        connection.execute(text("UPDATE interested_parties SET related_issue_ids = '[]' WHERE related_issue_ids IS NULL"))


def migrate_risk_columns() -> None:
    columns = {
        "risk_code": "VARCHAR", "process": "VARCHAR", "activity": "VARCHAR", "location": "VARCHAR", "business_associate": "VARCHAR",
        "transaction_type": "VARCHAR", "scenario": "TEXT", "involved_parties": "TEXT", "bribery_location": "VARCHAR", "bribery_form": "VARCHAR",
        "risk_factors": "JSON", "inherent_likelihood": "INTEGER", "inherent_impact": "INTEGER", "inherent_score": "INTEGER",
        "existing_controls": "JSON", "residual_likelihood": "INTEGER", "residual_impact": "INTEGER", "residual_score": "INTEGER",
        "treatment_plan": "TEXT", "owner": "VARCHAR", "review_date": "DATE", "related_party_ids": "JSON", "related_issue_ids": "JSON",
        "related_control_ids": "JSON", "related_objective_ids": "JSON", "evidence": "VARCHAR",
    }
    existing = {column["name"] for column in inspect(engine).get_columns("risks")}
    with engine.begin() as connection:
        for name, data_type in columns.items():
            if name not in existing:
                connection.execute(text(f"ALTER TABLE risks ADD COLUMN {name} {data_type}"))
        for name in ("risk_factors", "existing_controls", "related_party_ids", "related_issue_ids", "related_control_ids", "related_objective_ids"):
            connection.execute(text(f"UPDATE risks SET {name} = '[]' WHERE {name} IS NULL"))


def migrate_opportunity_columns() -> None:
    columns = {
        "opportunity_code": "VARCHAR", "source": "VARCHAR", "description": "TEXT", "expected_benefit": "TEXT",
        "priority": "VARCHAR", "target_date": "DATE", "status": "VARCHAR", "evidence": "VARCHAR",
    }
    existing = {column["name"] for column in inspect(engine).get_columns("opportunities")}
    with engine.begin() as connection:
        for name, data_type in columns.items():
            if name not in existing:
                connection.execute(text(f"ALTER TABLE opportunities ADD COLUMN {name} {data_type}"))
        connection.execute(text("UPDATE opportunities SET priority = 'medium' WHERE priority IS NULL"))
        connection.execute(text("UPDATE opportunities SET status = 'open' WHERE status IS NULL"))


def migrate_traceability_columns() -> None:
    columns = ("audit_requirement_ids", "evidence_ids", "finding_ids", "document_ids")
    tables = ("policies", "objectives", "interested_parties", "organizational_issues", "risks", "opportunities")
    with engine.begin() as connection:
        for table in tables:
            existing = {column["name"] for column in inspect(engine).get_columns(table)}
            for name in columns:
                if name not in existing:
                    connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} JSON"))
                connection.execute(text(f"UPDATE {table} SET {name} = '[]' WHERE {name} IS NULL"))


def migrate_audit_columns() -> None:
    columns = {
        "audit_number": "VARCHAR",
        "organization": "VARCHAR",
        "standard": "VARCHAR",
        "audit_type": "VARCHAR",
        "objective": "TEXT",
        "criteria": "TEXT",
        "start_date": "DATE",
        "end_date": "DATE",
        "opening_meeting": "DATETIME",
        "closing_meeting": "DATETIME",
        "report_due_date": "DATE",
        "scope": "TEXT",
        "scope_statement": "TEXT",
        "locations": "JSON",
        "functions": "JSON",
        "activities": "JSON",
        "lead_auditor": "VARCHAR",
        "auditors": "JSON",
        "technical_experts": "JSON",
        "observers": "JSON",
        "status": "VARCHAR",
        "archive_reason": "VARCHAR",
        "processes": "JSON",
    }
    existing = {column["name"] for column in inspect(engine).get_columns("audit_processes")}
    with engine.begin() as connection:
        for name, data_type in columns.items():
            if name not in existing:
                connection.execute(text(f"ALTER TABLE audit_processes ADD COLUMN {name} {data_type}"))
        for name in ("locations", "functions", "activities", "auditors", "technical_experts", "observers", "processes"):
            connection.execute(text(f"UPDATE audit_processes SET {name} = '[]' WHERE {name} IS NULL"))
        connection.execute(text("UPDATE audit_processes SET status = 'draft' WHERE status IS NULL"))


def migrate_audit_workpaper_columns() -> None:
    tables = {
        "audit_evidence": {
            "assessment_id": "VARCHAR",
            "audit_id": "VARCHAR",
            "description": "TEXT",
            "evidence_date": "DATE",
            "source": "VARCHAR",
            "process": "VARCHAR",
            "clause_code": "VARCHAR",
            "collected_by": "VARCHAR",
            "attachment": "VARCHAR",
            "linked_requirement_ids": "JSON",
            "linked_finding_ids": "JSON",
            "interview_data": "JSON",
            "sample_data": "JSON",
        },
        "audit_findings": {
            "audit_id": "VARCHAR",
            "finding_type": "VARCHAR",
            "clause_code": "VARCHAR",
            "process": "VARCHAR",
            "criterion": "TEXT",
            "objective_evidence": "TEXT",
            "statement_of_nonconformity": "TEXT",
            "linked_evidence_ids": "JSON",
            "auditor": "VARCHAR",
        },
        "audit_reports": {
            "template": "VARCHAR",
            "included_sections": "JSON",
            "conclusion": "TEXT",
            "configuration": "JSON",
        },
    }
    with engine.begin() as connection:
        for table, columns in tables.items():
            existing = {column["name"] for column in inspect(engine).get_columns(table)}
            for name, data_type in columns.items():
                if name not in existing:
                    connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {data_type}"))
            for name in ("linked_requirement_ids", "linked_finding_ids", "interview_data", "sample_data", "included_sections", "configuration"):
                if name in columns:
                    connection.execute(text(f"UPDATE {table} SET {name} = '{'{}' if name.endswith('data') or name == 'configuration' else '[]'}' WHERE {name} IS NULL"))
        if engine.dialect.name == "sqlite":
            evidence_columns = {column["name"]: column for column in inspect(engine).get_columns("audit_evidence")}
            if not evidence_columns["assessment_id"]["nullable"]:
                connection.execute(text("""
                    CREATE TABLE audit_evidence_new (
                        id VARCHAR PRIMARY KEY,
                        assessment_id VARCHAR,
                        audit_id VARCHAR,
                        title VARCHAR NOT NULL,
                        evidence_type VARCHAR,
                        document_ref VARCHAR,
                        summary TEXT,
                        description TEXT,
                        evidence_date DATE,
                        source VARCHAR,
                        process VARCHAR,
                        clause_code VARCHAR,
                        collected_by VARCHAR,
                        attachment VARCHAR,
                        linked_requirement_ids JSON,
                        linked_finding_ids JSON,
                        interview_data JSON,
                        sample_data JSON,
                        uploaded_at DATETIME,
                        created_at DATETIME NOT NULL
                    )
                """))
                connection.execute(text("""
                    INSERT INTO audit_evidence_new
                    SELECT id, assessment_id, audit_id, title, evidence_type, document_ref, summary,
                           description, evidence_date, source, process, clause_code, collected_by,
                           attachment, linked_requirement_ids, linked_finding_ids, interview_data,
                           sample_data, uploaded_at, created_at
                    FROM audit_evidence
                """))
                connection.execute(text("DROP TABLE audit_evidence"))
                connection.execute(text("ALTER TABLE audit_evidence_new RENAME TO audit_evidence"))


def run_migrations() -> None:
    """Apply Alembic migrations. Databases created before Alembic was adopted
    (tables exist but no ``alembic_version``) are stamped at head so existing
    data is preserved; ``create_all`` afterwards fills in any new tables."""
    from alembic import command
    from alembic.config import Config

    cfg = Config(str(Path(__file__).resolve().parent.parent / "alembic.ini"))
    cfg.set_main_option("script_location", str(Path(__file__).resolve().parent.parent / "alembic"))
    tables = set(inspect(engine).get_table_names())
    if "alembic_version" not in tables and "organizations" in tables:
        command.stamp(cfg, "head")
    else:
        command.upgrade(cfg, "head")


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
