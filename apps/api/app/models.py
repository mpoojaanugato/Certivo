from __future__ import annotations

from datetime import date, datetime
from typing import Optional
from uuid import uuid4

from sqlalchemy import JSON, Date, DateTime, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from pgvector.sqlalchemy import Vector

from app.config import settings

from app.database import Base


def uuid_str() -> str:
    return str(uuid4())


class Organization(Base):
    __tablename__ = "organizations"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    name: Mapped[str] = mapped_column(String, nullable=False)
    slug: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    doc_prefix: Mapped[str] = mapped_column(String, default="UC-DC")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class User(Base):
    """Application user, keyed by the Supabase Auth user id (auth.users.uid)."""

    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    email: Mapped[str] = mapped_column(String, nullable=False)
    full_name: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    memberships: Mapped[list["OrgMembership"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class OrgMembership(Base):
    __tablename__ = "org_memberships"
    __table_args__ = (UniqueConstraint("org_id", "user_id"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id", ondelete="CASCADE"))
    user_id: Mapped[str] = mapped_column(String, ForeignKey("users.id", ondelete="CASCADE"))
    role: Mapped[str] = mapped_column(String, default="member")  # owner | admin | member
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    org: Mapped[Organization] = relationship()
    user: Mapped[User] = relationship(back_populates="memberships")


class IsoClause(Base):
    __tablename__ = "iso_clauses"

    code: Mapped[str] = mapped_column(String, primary_key=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    parent_code: Mapped[Optional[str]] = mapped_column(String, ForeignKey("iso_clauses.code"), nullable=True)


class StandardClause(Base):
    """Clause tree for a specific standard edition (multi-standard aware).

    ``iso_clauses`` remains the legacy single-standard table; this table holds
    one row per (standard_code, clause code) so ISO 9001, ISO 14001, etc. can
    coexist without colliding on clause codes.
    """

    __tablename__ = "standard_clauses"

    standard_code: Mapped[str] = mapped_column(String, primary_key=True)
    code: Mapped[str] = mapped_column(String, primary_key=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    parent_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)


class Document(Base):
    __tablename__ = "documents"
    __table_args__ = (UniqueConstraint("org_id", "doc_no"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    doc_no: Mapped[str] = mapped_column(String, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)
    category: Mapped[str] = mapped_column(String, default="controlled")
    status: Mapped[str] = mapped_column(String, default="active")
    revision: Mapped[int] = mapped_column(Integer, default=1)
    clause_code: Mapped[Optional[str]] = mapped_column(String, ForeignKey("iso_clauses.code"), nullable=True)
    effective_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    revisions: Mapped[list["DocumentRevision"]] = relationship(back_populates="document", cascade="all, delete-orphan")


class DocumentRevision(Base):
    __tablename__ = "document_revisions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    document_id: Mapped[str] = mapped_column(String, ForeignKey("documents.id"))
    revision: Mapped[int] = mapped_column(Integer, nullable=False)
    change_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    document: Mapped[Document] = relationship(back_populates="revisions")


class Procedure(Base):
    __tablename__ = "procedures"
    __table_args__ = (UniqueConstraint("org_id", "proc_no"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    proc_no: Mapped[str] = mapped_column(String, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)
    clause_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    owner: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, default="draft")
    revision: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Ncr(Base):
    __tablename__ = "ncrs"
    __table_args__ = (UniqueConstraint("org_id", "ncr_no"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    ncr_no: Mapped[str] = mapped_column(String, nullable=False)
    ncr_type: Mapped[str] = mapped_column(String, default="internal")
    issued_to: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    date_issued: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    days_to_close: Mapped[Optional[int]] = mapped_column(Integer, default=14)
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    raised_by: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String, default="open")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Policy(Base):
    __tablename__ = "policies"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    title: Mapped[str] = mapped_column(String, nullable=False)
    policy_number: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    version: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    effective_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    review_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    owner: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    approver: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    approval_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    body: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    attached_document: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    related_objectives: Mapped[list] = mapped_column(JSON, default=list)
    related_risks: Mapped[list] = mapped_column(JSON, default=list)
    related_controls: Mapped[list] = mapped_column(JSON, default=list)
    communicated_to: Mapped[list] = mapped_column(JSON, default=list)
    communication_methods: Mapped[list] = mapped_column(JSON, default=list)
    communicated_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    audit_requirement_ids: Mapped[list] = mapped_column(JSON, default=list)
    evidence_ids: Mapped[list] = mapped_column(JSON, default=list)
    finding_ids: Mapped[list] = mapped_column(JSON, default=list)
    document_ids: Mapped[list] = mapped_column(JSON, default=list)
    clause_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, default="draft")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class PolicyRevision(Base):
    __tablename__ = "policy_revisions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    policy_id: Mapped[str] = mapped_column(String, ForeignKey("policies.id"))
    version: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    changed_by: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    snapshot: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Objective(Base):
    __tablename__ = "objectives"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    title: Mapped[str] = mapped_column(String, nullable=False)
    objective_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    metric: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    target: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    baseline: Mapped[Optional[float]] = mapped_column(Numeric, nullable=True)
    target_value: Mapped[Optional[float]] = mapped_column(Numeric, nullable=True)
    unit: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    measurement_method: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    owner: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    start_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    review_frequency: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    current_value: Mapped[Optional[float]] = mapped_column(Numeric, nullable=True)
    comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    evidence: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    related_risks: Mapped[list] = mapped_column(JSON, default=list)
    related_opportunities: Mapped[list] = mapped_column(JSON, default=list)
    related_controls: Mapped[list] = mapped_column(JSON, default=list)
    audit_requirement_ids: Mapped[list] = mapped_column(JSON, default=list)
    evidence_ids: Mapped[list] = mapped_column(JSON, default=list)
    finding_ids: Mapped[list] = mapped_column(JSON, default=list)
    document_ids: Mapped[list] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String, default="open")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class ObjectiveResult(Base):
    __tablename__ = "objective_results"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    objective_id: Mapped[str] = mapped_column(String, ForeignKey("objectives.id"))
    period: Mapped[str] = mapped_column(String, nullable=False)
    actual_value: Mapped[float] = mapped_column(Numeric, nullable=False)
    status: Mapped[str] = mapped_column(String, default="on_track")
    comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    evidence: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class InterestedParty(Base):
    __tablename__ = "interested_parties"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    name: Mapped[str] = mapped_column(String, nullable=False)
    party_type: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    needs: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    category: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    internal_external: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    expectations: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    applicable_requirements: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    abms_relevance: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    influence: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    risk_relevance: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    monitoring_method: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    review_frequency: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    owner: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    evidence: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    last_review: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    next_review: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    related_issue_ids: Mapped[list] = mapped_column(JSON, default=list)
    audit_requirement_ids: Mapped[list] = mapped_column(JSON, default=list)
    evidence_ids: Mapped[list] = mapped_column(JSON, default=list)
    finding_ids: Mapped[list] = mapped_column(JSON, default=list)
    document_ids: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class OrganizationalIssue(Base):
    __tablename__ = "organizational_issues"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    issue_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    issue_type: Mapped[str] = mapped_column(String, default="internal")
    title: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    relevant_function: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    impact: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    abms_relevance: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    source: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    review_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    owner: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    related_party_ids: Mapped[list] = mapped_column(JSON, default=list)
    related_risk_ids: Mapped[list] = mapped_column(JSON, default=list)
    related_opportunity_ids: Mapped[list] = mapped_column(JSON, default=list)
    related_control_ids: Mapped[list] = mapped_column(JSON, default=list)
    related_objective_ids: Mapped[list] = mapped_column(JSON, default=list)
    audit_requirement_ids: Mapped[list] = mapped_column(JSON, default=list)
    evidence_ids: Mapped[list] = mapped_column(JSON, default=list)
    finding_ids: Mapped[list] = mapped_column(JSON, default=list)
    document_ids: Mapped[list] = mapped_column(JSON, default=list)
    evidence: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Risk(Base):
    __tablename__ = "risks"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    title: Mapped[str] = mapped_column(String, nullable=False)
    risk_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    process: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    activity: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    location: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    business_associate: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    transaction_type: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    scenario: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    involved_parties: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    bribery_location: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    bribery_form: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    risk_factors: Mapped[list] = mapped_column(JSON, default=list)
    likelihood: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    impact: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    inherent_likelihood: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    inherent_impact: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    inherent_score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    existing_controls: Mapped[list] = mapped_column(JSON, default=list)
    residual_likelihood: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    residual_impact: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    residual_score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    treatment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    treatment_plan: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    owner: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    review_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    related_party_ids: Mapped[list] = mapped_column(JSON, default=list)
    related_issue_ids: Mapped[list] = mapped_column(JSON, default=list)
    related_control_ids: Mapped[list] = mapped_column(JSON, default=list)
    related_objective_ids: Mapped[list] = mapped_column(JSON, default=list)
    audit_requirement_ids: Mapped[list] = mapped_column(JSON, default=list)
    evidence_ids: Mapped[list] = mapped_column(JSON, default=list)
    finding_ids: Mapped[list] = mapped_column(JSON, default=list)
    document_ids: Mapped[list] = mapped_column(JSON, default=list)
    evidence: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    clause_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Opportunity(Base):
    __tablename__ = "opportunities"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    opportunity_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    source: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    expected_benefit: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    action: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    owner: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    priority: Mapped[str] = mapped_column(String, default="medium")
    target_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String, default="open")
    evidence: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    audit_requirement_ids: Mapped[list] = mapped_column(JSON, default=list)
    evidence_ids: Mapped[list] = mapped_column(JSON, default=list)
    finding_ids: Mapped[list] = mapped_column(JSON, default=list)
    document_ids: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class OpportunityAction(Base):
    __tablename__ = "opportunity_actions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    opportunity_id: Mapped[str] = mapped_column(String, ForeignKey("opportunities.id"))
    action: Mapped[str] = mapped_column(Text, nullable=False)
    responsible_person: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    evidence: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    completion: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String, default="open")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Instrument(Base):
    __tablename__ = "instruments"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    instrument_id: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    serial_no: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    location: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    last_cal: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    interval_months: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    next_due: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String, default="in_tolerance")
    responsible: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Supplier(Base):
    __tablename__ = "suppliers"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    name: Mapped[str] = mapped_column(String, nullable=False)
    category: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    risk_level: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    due_diligence_status: Mapped[Optional[str]] = mapped_column(String, default="pending")
    commitment_status: Mapped[Optional[str]] = mapped_column(String, default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Personnel(Base):
    __tablename__ = "personnel"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    full_name: Mapped[str] = mapped_column(String, nullable=False)
    role: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    department: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    competence_status: Mapped[Optional[str]] = mapped_column(String, default="pending")
    last_training: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Feedback(Base):
    __tablename__ = "feedback"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    source: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class AuditProcess(Base):
    __tablename__ = "audit_processes"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[str] = mapped_column(String, nullable=False)
    audit_number: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    organization: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    standard: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    audit_type: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    objective: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    criteria: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    start_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    opening_meeting: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    closing_meeting: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    report_due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    scope: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    scope_statement: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    locations: Mapped[list] = mapped_column(JSON, default=list)
    functions: Mapped[list] = mapped_column(JSON, default=list)
    activities: Mapped[list] = mapped_column(JSON, default=list)
    lead_auditor: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    auditors: Mapped[list] = mapped_column(JSON, default=list)
    technical_experts: Mapped[list] = mapped_column(JSON, default=list)
    observers: Mapped[list] = mapped_column(JSON, default=list)
    processes: Mapped[list] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String, default="draft")
    archive_reason: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    ncr_count: Mapped[int] = mapped_column(Integer, default=0)
    ofi_count: Mapped[int] = mapped_column(Integer, default=0)
    score: Mapped[Optional[float]] = mapped_column(Numeric, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    cells: Mapped[list["AuditCell"]] = relationship(cascade="all, delete-orphan")


class AuditCell(Base):
    __tablename__ = "audit_cells"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    process_id: Mapped[str] = mapped_column(String, ForeignKey("audit_processes.id"))
    month: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String, default="planned")


class AuditTeam(Base):
    __tablename__ = "audit_team"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    name: Mapped[str] = mapped_column(String, nullable=False)
    role: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    department: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    email: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    is_lead: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class AuditRequirement(Base):
    __tablename__ = "audit_requirements"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    process_id: Mapped[str] = mapped_column(String, ForeignKey("audit_processes.id"))
    code: Mapped[str] = mapped_column(String, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)
    clause_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    owner: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, default="planned")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class AuditAssessment(Base):
    __tablename__ = "audit_assessments"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    requirement_id: Mapped[str] = mapped_column(String, ForeignKey("audit_requirements.id"))
    assessor: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    assessed_on: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    result: Mapped[str] = mapped_column(String, default="not_started")
    score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class AuditEvidence(Base):
    __tablename__ = "audit_evidence"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    assessment_id: Mapped[Optional[str]] = mapped_column(String, ForeignKey("audit_assessments.id"), nullable=True)
    audit_id: Mapped[Optional[str]] = mapped_column(String, ForeignKey("audit_processes.id"), nullable=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    evidence_type: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    document_ref: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    evidence_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    source: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    process: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    clause_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    collected_by: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    attachment: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    linked_requirement_ids: Mapped[list] = mapped_column(JSON, default=list)
    linked_finding_ids: Mapped[list] = mapped_column(JSON, default=list)
    interview_data: Mapped[dict] = mapped_column(JSON, default=dict)
    sample_data: Mapped[dict] = mapped_column(JSON, default=dict)
    uploaded_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class AuditFinding(Base):
    __tablename__ = "audit_findings"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    audit_id: Mapped[Optional[str]] = mapped_column(String, ForeignKey("audit_processes.id"), nullable=True)
    requirement_id: Mapped[Optional[str]] = mapped_column(String, ForeignKey("audit_requirements.id"), nullable=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    finding_type: Mapped[str] = mapped_column(String, default="observation")
    clause_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    process: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    criterion: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    objective_evidence: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    statement_of_nonconformity: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    linked_evidence_ids: Mapped[list] = mapped_column(JSON, default=list)
    auditor: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    severity: Mapped[str] = mapped_column(String, default="medium")
    status: Mapped[str] = mapped_column(String, default="open")
    reported_by: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    reported_at: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class CorrectiveAction(Base):
    __tablename__ = "corrective_actions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    finding_id: Mapped[str] = mapped_column(String, ForeignKey("audit_findings.id"))
    title: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    owner: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    priority: Mapped[str] = mapped_column(String, default="medium")
    status: Mapped[str] = mapped_column(String, default="open")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class ActionEvidence(Base):
    __tablename__ = "action_evidence"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    corrective_action_id: Mapped[str] = mapped_column(String, ForeignKey("corrective_actions.id"))
    title: Mapped[str] = mapped_column(String, nullable=False)
    document_ref: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    uploaded_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Verification(Base):
    __tablename__ = "verification"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    corrective_action_id: Mapped[str] = mapped_column(String, ForeignKey("corrective_actions.id"))
    verifier: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    verified_on: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    result: Mapped[str] = mapped_column(String, default="pending")
    comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class AuditReport(Base):
    __tablename__ = "audit_reports"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    process_id: Mapped[Optional[str]] = mapped_column(String, ForeignKey("audit_processes.id"), nullable=True)
    report_no: Mapped[str] = mapped_column(String, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)
    report_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    template: Mapped[str] = mapped_column(String, default="ISO 37001 Internal Audit")
    included_sections: Mapped[list] = mapped_column(JSON, default=list)
    conclusion: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    configuration: Mapped[dict] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(String, default="draft")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class KnowledgeDocument(Base):
    """A master standard document (e.g. ISO 37001:2025, ISO 9001:2026) ingested
    into the vector knowledge base."""

    __tablename__ = "knowledge_documents"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    standard_code: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)
    source_filename: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    pdf_path: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, default="processing")  # processing | ready | error
    error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    chunk_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    chunks: Mapped[list["KnowledgeChunk"]] = relationship(cascade="all, delete-orphan")


class KnowledgeChunk(Base):
    __tablename__ = "knowledge_chunks"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    document_id: Mapped[str] = mapped_column(String, ForeignKey("knowledge_documents.id", ondelete="CASCADE"))
    standard_code: Mapped[str] = mapped_column(String, nullable=False, index=True)
    clause_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    clause_title: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    page: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    chunk_index: Mapped[int] = mapped_column(Integer, default=0)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    # pgvector VECTOR on Postgres; SQLite accepts the type name and stores the
    # '[...]' text representation, which still round-trips through the type.
    # NULL when the standard was ingested without an embeddings provider —
    # those chunks are still usable via keyword/full-text search.
    embedding: Mapped[Optional[list]] = mapped_column(Vector(settings.embedding_dimensions), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class ManagementReview(Base):
    __tablename__ = "management_reviews"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)
    scheduled_on: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String, default="planned")
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class AbmsProcess(Base):
    __tablename__ = "abms_processes"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    name: Mapped[str] = mapped_column(String, nullable=False)
    document_number: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    iso_clause: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    owner: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    prepared_by: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    core_team: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    customer: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    revision: Mapped[int] = mapped_column(Integer, default=0)
    effective_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    revision_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    customer_approval_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String, default="draft")
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class CustomerRequirement(Base):
    """ISO 9001 §8.2 — requirements for products and services."""

    __tablename__ = "customer_requirements"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    standard_code: Mapped[str] = mapped_column(String, default="ISO 9001:2026")
    customer: Mapped[str] = mapped_column(String, nullable=False)
    ref: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String, default="determined")  # determined | in_review | confirmed | changed
    clause_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class DesignProject(Base):
    """ISO 9001 §8.3 — design and development of products and services."""

    __tablename__ = "design_projects"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    standard_code: Mapped[str] = mapped_column(String, default="ISO 9001:2026")
    title: Mapped[str] = mapped_column(String, nullable=False)
    product_service: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    stage: Mapped[Optional[str]] = mapped_column(String, nullable=True)  # planning | inputs | controls | outputs | verification | validation | change
    lead: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, default="planning")
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    clause_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class ProductionOrder(Base):
    """ISO 9001 §8.5 — production and service provision."""

    __tablename__ = "production_orders"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    standard_code: Mapped[str] = mapped_column(String, default="ISO 9001:2026")
    order_ref: Mapped[str] = mapped_column(String, nullable=False)
    product_service: Mapped[str] = mapped_column(String, nullable=False)
    quantity: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    planned_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String, default="planned")  # planned | in_progress | released | held
    identification: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # traceability
    preservation: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    clause_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class ReleaseRecord(Base):
    """ISO 9001 §8.6 — release of products and services."""

    __tablename__ = "release_records"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=uuid_str)
    org_id: Mapped[str] = mapped_column(String, ForeignKey("organizations.id"))
    standard_code: Mapped[str] = mapped_column(String, default="ISO 9001:2026")
    release_ref: Mapped[str] = mapped_column(String, nullable=False)
    item_ref: Mapped[str] = mapped_column(String, nullable=False)
    criteria: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    decision: Mapped[str] = mapped_column(String, default="released")  # released | conditional | rejected
    released_by: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    release_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    clause_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
