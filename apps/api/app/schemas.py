from __future__ import annotations

from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class OrmModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class OrganizationOut(OrmModel):
    id: str
    name: str
    slug: str
    doc_prefix: str


class OrgMembershipOut(OrmModel):
    org_id: str
    user_id: str
    role: str
    org_name: Optional[str] = None
    org_slug: Optional[str] = None


class OrgWithRole(OrmModel):
    id: str
    name: str
    slug: str
    doc_prefix: str
    role: str


class OrgCreateIn(BaseModel):
    name: str
    slug: Optional[str] = None
    doc_prefix: Optional[str] = None
    seed_sample_data: bool = False


class OrgUpdateIn(BaseModel):
    name: Optional[str] = None
    doc_prefix: Optional[str] = None


class MemberAddIn(BaseModel):
    email: str
    role: str = "member"


class MemberOut(OrmModel):
    user_id: str
    email: str
    full_name: Optional[str] = None
    role: str
    created_at: Optional[datetime] = None


class MeOut(BaseModel):
    user: dict
    orgs: list[OrgWithRole]
    active_org_id: Optional[str] = None
    role: Optional[str] = None
    auth_mode: str = "supabase"


class ClauseOut(OrmModel):
    code: str
    title: str
    parent_code: Optional[str] = None


class KnowledgeSearchResult(BaseModel):
    standard_code: Optional[str] = None
    clause_code: str
    title: str
    page: int
    excerpt: str
    score: float


class KnowledgeAskIn(BaseModel):
    query: str
    standard: Optional[str] = None
    clause: Optional[str] = None


class KnowledgeSource(BaseModel):
    standard_code: Optional[str] = None
    clause_code: Optional[str] = None
    title: str
    page: Optional[int] = None
    score: float


class KnowledgeAskOut(BaseModel):
    answer: str
    sources: list[KnowledgeSource]
    model: str


class KnowledgeDocumentOut(BaseModel):
    id: str
    standard_code: str
    title: str
    source_filename: Optional[str] = None
    status: str
    chunk_count: int
    created_at: Optional[datetime] = None


class KnowledgeValidationIn(BaseModel):
    clause_code: str
    details: str = Field(min_length=1)


class KnowledgeRequirement(BaseModel):
    requirement: str
    status: str
    matched_terms: list[str] = []


class KnowledgeValidationOut(BaseModel):
    clause_code: str
    title: str
    result: str
    summary: str
    requirements: list[KnowledgeRequirement]
    pages: list[int]
    limitation: str


class DocumentIn(BaseModel):
    title: str
    doc_no: Optional[str] = None
    category: str = "controlled"
    status: str = "active"
    clause_code: Optional[str] = None
    effective_date: Optional[date] = None


class DocumentOut(OrmModel):
    id: str
    org_id: str
    doc_no: str
    title: str
    category: str
    status: str
    revision: int
    clause_code: Optional[str] = None
    effective_date: Optional[date] = None
    created_at: Optional[datetime] = None


class ProcedureIn(BaseModel):
    title: str
    proc_no: Optional[str] = None
    clause_code: Optional[str] = None
    owner: Optional[str] = None
    status: str = "draft"


class ProcedureOut(OrmModel):
    id: str
    org_id: str
    proc_no: str
    title: str
    clause_code: Optional[str] = None
    owner: Optional[str] = None
    status: str
    revision: int
    created_at: Optional[datetime] = None


class NcrIn(BaseModel):
    ncr_type: str = "internal"
    issued_to: Optional[str] = None
    date_issued: Optional[date] = None
    days_to_close: int = 14
    due_date: Optional[date] = None
    raised_by: Optional[str] = None
    summary: Optional[str] = None
    description: Optional[str] = None
    status: str = "open"


class NcrOut(OrmModel):
    id: str
    org_id: str
    ncr_no: str
    ncr_type: str
    issued_to: Optional[str] = None
    date_issued: Optional[date] = None
    days_to_close: Optional[int] = None
    due_date: Optional[date] = None
    raised_by: Optional[str] = None
    summary: Optional[str] = None
    description: Optional[str] = None
    status: str
    created_at: Optional[datetime] = None


class PolicyIn(BaseModel):
    title: str
    policy_number: Optional[str] = None
    version: Optional[str] = None
    effective_date: Optional[date] = None
    review_date: Optional[date] = None
    owner: Optional[str] = None
    approver: Optional[str] = None
    approval_date: Optional[date] = None
    body: Optional[str] = None
    attached_document: Optional[str] = None
    related_objectives: list[str] = []
    related_risks: list[str] = []
    related_controls: list[str] = []
    communicated_to: list[str] = []
    communication_methods: list[str] = []
    communicated_date: Optional[date] = None
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []
    clause_code: Optional[str] = "5.2"
    status: str = "draft"


class PolicyOut(OrmModel):
    id: str
    org_id: str
    title: str
    policy_number: Optional[str] = None
    version: Optional[str] = None
    effective_date: Optional[date] = None
    review_date: Optional[date] = None
    owner: Optional[str] = None
    approver: Optional[str] = None
    approval_date: Optional[date] = None
    body: Optional[str] = None
    attached_document: Optional[str] = None
    related_objectives: list[str] = []
    related_risks: list[str] = []
    related_controls: list[str] = []
    communicated_to: list[str] = []
    communication_methods: list[str] = []
    communicated_date: Optional[date] = None
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []
    clause_code: Optional[str] = None
    status: str
    created_at: Optional[datetime] = None


class PolicyRevisionOut(OrmModel):
    id: str
    policy_id: str
    version: Optional[str] = None
    changed_by: Optional[str] = None
    snapshot: dict
    created_at: Optional[datetime] = None


class ObjectiveIn(BaseModel):
    title: str
    objective_code: Optional[str] = None
    metric: Optional[str] = None
    target: Optional[str] = None
    baseline: Optional[float] = None
    target_value: Optional[float] = None
    unit: Optional[str] = None
    measurement_method: Optional[str] = None
    owner: Optional[str] = None
    start_date: Optional[date] = None
    due_date: Optional[date] = None
    review_frequency: Optional[str] = None
    current_value: Optional[float] = None
    comments: Optional[str] = None
    evidence: Optional[str] = None
    related_risks: list[str] = []
    related_opportunities: list[str] = []
    related_controls: list[str] = []
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []
    status: str = "open"


class ObjectiveOut(OrmModel):
    id: str
    org_id: str
    title: str
    objective_code: Optional[str] = None
    metric: Optional[str] = None
    target: Optional[str] = None
    baseline: Optional[float] = None
    target_value: Optional[float] = None
    unit: Optional[str] = None
    measurement_method: Optional[str] = None
    owner: Optional[str] = None
    start_date: Optional[date] = None
    due_date: Optional[date] = None
    review_frequency: Optional[str] = None
    current_value: Optional[float] = None
    comments: Optional[str] = None
    evidence: Optional[str] = None
    related_risks: list[str] = []
    related_opportunities: list[str] = []
    related_controls: list[str] = []
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []
    status: str
    created_at: Optional[datetime] = None


class ObjectiveResultIn(BaseModel):
    period: str
    actual_value: float
    status: str = "on_track"
    comments: Optional[str] = None
    evidence: Optional[str] = None


class ObjectiveResultOut(OrmModel):
    id: str
    objective_id: str
    period: str
    actual_value: float
    status: str
    comments: Optional[str] = None
    evidence: Optional[str] = None
    created_at: Optional[datetime] = None


class AuditRequirementIn(BaseModel):
    code: str
    title: str
    clause_code: Optional[str] = None
    description: Optional[str] = None
    owner: Optional[str] = None
    status: str = "planned"


class AuditRequirementOut(OrmModel):
    id: str
    org_id: str
    process_id: str
    code: str
    title: str
    clause_code: Optional[str] = None
    description: Optional[str] = None
    owner: Optional[str] = None
    status: str
    created_at: Optional[datetime] = None


class AuditAssessmentIn(BaseModel):
    assessor: Optional[str] = None
    assessed_on: Optional[date] = None
    result: str = "not_started"
    score: Optional[int] = None
    notes: Optional[str] = None


class AuditAssessmentOut(OrmModel):
    id: str
    requirement_id: str
    assessor: Optional[str] = None
    assessed_on: Optional[date] = None
    result: str
    score: Optional[int] = None
    notes: Optional[str] = None
    created_at: Optional[datetime] = None


class AuditEvidenceIn(BaseModel):
    title: str
    evidence_type: Optional[str] = None
    document_ref: Optional[str] = None
    summary: Optional[str] = None
    audit_id: Optional[str] = None
    assessment_id: Optional[str] = None
    description: Optional[str] = None
    evidence_date: Optional[date] = None
    source: Optional[str] = None
    process: Optional[str] = None
    clause_code: Optional[str] = None
    collected_by: Optional[str] = None
    attachment: Optional[str] = None
    linked_requirement_ids: list[str] = []
    linked_finding_ids: list[str] = []
    interview_data: dict = {}
    sample_data: dict = {}


class AuditEvidenceOut(OrmModel):
    id: str
    assessment_id: Optional[str] = None
    audit_id: Optional[str] = None
    title: str
    evidence_type: Optional[str] = None
    document_ref: Optional[str] = None
    summary: Optional[str] = None
    description: Optional[str] = None
    evidence_date: Optional[date] = None
    source: Optional[str] = None
    process: Optional[str] = None
    clause_code: Optional[str] = None
    collected_by: Optional[str] = None
    attachment: Optional[str] = None
    linked_requirement_ids: list[str] = []
    linked_finding_ids: list[str] = []
    interview_data: dict = {}
    sample_data: dict = {}
    uploaded_at: Optional[datetime] = None
    created_at: Optional[datetime] = None


class AuditFindingIn(BaseModel):
    audit_id: Optional[str] = None
    requirement_id: Optional[str] = None
    title: str
    description: Optional[str] = None
    finding_type: str = "observation"
    clause_code: Optional[str] = None
    process: Optional[str] = None
    criterion: Optional[str] = None
    objective_evidence: Optional[str] = None
    statement_of_nonconformity: Optional[str] = None
    linked_evidence_ids: list[str] = []
    auditor: Optional[str] = None
    severity: str = "medium"
    status: str = "open"
    reported_by: Optional[str] = None
    reported_at: Optional[date] = None


class AuditFindingOut(OrmModel):
    id: str
    org_id: str
    audit_id: Optional[str] = None
    requirement_id: Optional[str] = None
    title: str
    description: Optional[str] = None
    finding_type: str
    clause_code: Optional[str] = None
    process: Optional[str] = None
    criterion: Optional[str] = None
    objective_evidence: Optional[str] = None
    statement_of_nonconformity: Optional[str] = None
    linked_evidence_ids: list[str] = []
    auditor: Optional[str] = None
    severity: str
    status: str
    reported_by: Optional[str] = None
    reported_at: Optional[date] = None
    created_at: Optional[datetime] = None


class AuditReportIn(BaseModel):
    template: str = "ISO 37001 Internal Audit"
    included_sections: list[str] = []
    conclusion: Optional[str] = None
    configuration: dict = {}


class AuditReportOut(OrmModel):
    id: str
    org_id: str
    process_id: Optional[str] = None
    report_no: str
    title: str
    report_date: Optional[date] = None
    summary: Optional[str] = None
    template: str
    included_sections: list[str] = []
    conclusion: Optional[str] = None
    configuration: dict = {}
    status: str
    created_at: Optional[datetime] = None


class PartyIn(BaseModel):
    name: str
    party_type: Optional[str] = None
    needs: Optional[str] = None
    category: Optional[str] = None
    internal_external: Optional[str] = None
    expectations: Optional[str] = None
    applicable_requirements: Optional[str] = None
    abms_relevance: Optional[str] = None
    influence: Optional[str] = None
    risk_relevance: Optional[str] = None
    monitoring_method: Optional[str] = None
    review_frequency: Optional[str] = None
    owner: Optional[str] = None
    evidence: Optional[str] = None
    last_review: Optional[date] = None
    next_review: Optional[date] = None
    related_issue_ids: list[str] = []
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []


class PartyOut(OrmModel):
    id: str
    org_id: str
    name: str
    party_type: Optional[str] = None
    needs: Optional[str] = None
    category: Optional[str] = None
    internal_external: Optional[str] = None
    expectations: Optional[str] = None
    applicable_requirements: Optional[str] = None
    abms_relevance: Optional[str] = None
    influence: Optional[str] = None
    risk_relevance: Optional[str] = None
    monitoring_method: Optional[str] = None
    review_frequency: Optional[str] = None
    owner: Optional[str] = None
    evidence: Optional[str] = None
    last_review: Optional[date] = None
    next_review: Optional[date] = None
    related_issue_ids: list[str] = []
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []
    created_at: Optional[datetime] = None


class IssueIn(BaseModel):
    issue_code: Optional[str] = None
    issue_type: str = "internal"
    title: str
    description: Optional[str] = None
    relevant_function: Optional[str] = None
    impact: Optional[str] = None
    abms_relevance: Optional[str] = None
    source: Optional[str] = None
    review_date: Optional[date] = None
    owner: Optional[str] = None
    related_party_ids: list[str] = []
    related_risk_ids: list[str] = []
    related_opportunity_ids: list[str] = []
    related_control_ids: list[str] = []
    related_objective_ids: list[str] = []
    evidence: Optional[str] = None
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []


class IssueOut(OrmModel):
    id: str
    org_id: str
    issue_code: Optional[str] = None
    issue_type: str
    title: str
    description: Optional[str] = None
    relevant_function: Optional[str] = None
    impact: Optional[str] = None
    abms_relevance: Optional[str] = None
    source: Optional[str] = None
    review_date: Optional[date] = None
    owner: Optional[str] = None
    related_party_ids: list[str] = []
    related_risk_ids: list[str] = []
    related_opportunity_ids: list[str] = []
    related_control_ids: list[str] = []
    related_objective_ids: list[str] = []
    evidence: Optional[str] = None
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []
    created_at: Optional[datetime] = None


class RiskIn(BaseModel):
    title: str
    risk_code: Optional[str] = None
    process: Optional[str] = None
    activity: Optional[str] = None
    location: Optional[str] = None
    business_associate: Optional[str] = None
    transaction_type: Optional[str] = None
    scenario: Optional[str] = None
    involved_parties: Optional[str] = None
    bribery_location: Optional[str] = None
    bribery_form: Optional[str] = None
    risk_factors: list[str] = []
    likelihood: Optional[str] = None
    impact: Optional[str] = None
    inherent_likelihood: Optional[int] = Field(default=None, ge=1, le=5)
    inherent_impact: Optional[int] = Field(default=None, ge=1, le=5)
    inherent_score: Optional[int] = None
    existing_controls: list[str] = []
    residual_likelihood: Optional[int] = Field(default=None, ge=1, le=5)
    residual_impact: Optional[int] = Field(default=None, ge=1, le=5)
    residual_score: Optional[int] = None
    treatment: Optional[str] = None
    treatment_plan: Optional[str] = None
    owner: Optional[str] = None
    review_date: Optional[date] = None
    related_party_ids: list[str] = []
    related_issue_ids: list[str] = []
    related_control_ids: list[str] = []
    related_objective_ids: list[str] = []
    evidence: Optional[str] = None
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []
    clause_code: Optional[str] = "4.5"


class RiskOut(OrmModel):
    id: str
    org_id: str
    title: str
    risk_code: Optional[str] = None
    process: Optional[str] = None
    activity: Optional[str] = None
    location: Optional[str] = None
    business_associate: Optional[str] = None
    transaction_type: Optional[str] = None
    scenario: Optional[str] = None
    involved_parties: Optional[str] = None
    bribery_location: Optional[str] = None
    bribery_form: Optional[str] = None
    risk_factors: list[str] = []
    likelihood: Optional[str] = None
    impact: Optional[str] = None
    inherent_likelihood: Optional[int] = None
    inherent_impact: Optional[int] = None
    inherent_score: Optional[int] = None
    existing_controls: list[str] = []
    residual_likelihood: Optional[int] = None
    residual_impact: Optional[int] = None
    residual_score: Optional[int] = None
    treatment: Optional[str] = None
    treatment_plan: Optional[str] = None
    owner: Optional[str] = None
    review_date: Optional[date] = None
    related_party_ids: list[str] = []
    related_issue_ids: list[str] = []
    related_control_ids: list[str] = []
    related_objective_ids: list[str] = []
    evidence: Optional[str] = None
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []
    clause_code: Optional[str] = None
    created_at: Optional[datetime] = None


class OpportunityIn(BaseModel):
    title: str
    opportunity_code: Optional[str] = None
    source: Optional[str] = None
    description: Optional[str] = None
    expected_benefit: Optional[str] = None
    action: Optional[str] = None
    owner: Optional[str] = None
    priority: str = "medium"
    target_date: Optional[date] = None
    status: str = "open"
    evidence: Optional[str] = None
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []


class OpportunityOut(OrmModel):
    id: str
    org_id: str
    title: str
    opportunity_code: Optional[str] = None
    source: Optional[str] = None
    description: Optional[str] = None
    expected_benefit: Optional[str] = None
    action: Optional[str] = None
    owner: Optional[str] = None
    priority: str
    target_date: Optional[date] = None
    status: str
    evidence: Optional[str] = None
    audit_requirement_ids: list[str] = []
    evidence_ids: list[str] = []
    finding_ids: list[str] = []
    document_ids: list[str] = []
    created_at: Optional[datetime] = None


class OpportunityActionIn(BaseModel):
    action: str
    responsible_person: Optional[str] = None
    due_date: Optional[date] = None
    evidence: Optional[str] = None
    completion: int = Field(default=0, ge=0, le=100)
    status: str = "open"


class OpportunityActionOut(OrmModel):
    id: str
    opportunity_id: str
    action: str
    responsible_person: Optional[str] = None
    due_date: Optional[date] = None
    evidence: Optional[str] = None
    completion: int
    status: str
    created_at: Optional[datetime] = None


class InstrumentIn(BaseModel):
    instrument_id: str
    description: Optional[str] = None
    serial_no: Optional[str] = None
    location: Optional[str] = None
    last_cal: Optional[date] = None
    interval_months: Optional[int] = None
    next_due: Optional[date] = None
    status: str = "in_tolerance"
    responsible: Optional[str] = None


class InstrumentOut(OrmModel):
    id: str
    org_id: str
    instrument_id: str
    description: Optional[str] = None
    serial_no: Optional[str] = None
    location: Optional[str] = None
    last_cal: Optional[date] = None
    interval_months: Optional[int] = None
    next_due: Optional[date] = None
    status: str
    responsible: Optional[str] = None
    created_at: Optional[datetime] = None


class SupplierIn(BaseModel):
    name: str
    category: Optional[str] = None
    risk_level: Optional[str] = None
    due_diligence_status: str = "pending"
    commitment_status: str = "pending"


class SupplierOut(OrmModel):
    id: str
    org_id: str
    name: str
    category: Optional[str] = None
    risk_level: Optional[str] = None
    due_diligence_status: Optional[str] = None
    commitment_status: Optional[str] = None
    created_at: Optional[datetime] = None


class PersonnelIn(BaseModel):
    full_name: str
    role: Optional[str] = None
    department: Optional[str] = None
    competence_status: str = "pending"
    last_training: Optional[date] = None


class PersonnelOut(OrmModel):
    id: str
    org_id: str
    full_name: str
    role: Optional[str] = None
    department: Optional[str] = None
    competence_status: Optional[str] = None
    last_training: Optional[date] = None
    created_at: Optional[datetime] = None


class FeedbackIn(BaseModel):
    source: Optional[str] = None
    summary: Optional[str] = None
    score: Optional[int] = Field(default=None, ge=1, le=5)


class FeedbackOut(OrmModel):
    id: str
    org_id: str
    source: Optional[str] = None
    summary: Optional[str] = None
    score: Optional[int] = None
    created_at: Optional[datetime] = None


class AuditProcessIn(BaseModel):
    year: int
    name: str


class AuditProcessOut(OrmModel):
    id: str
    org_id: str
    year: int
    name: str
    ncr_count: int
    ofi_count: int
    score: Optional[float] = None
    cells: list[dict] = []
    created_at: Optional[datetime] = None


class ReviewIn(BaseModel):
    year: int
    title: str
    scheduled_on: Optional[date] = None
    status: str = "planned"
    notes: Optional[str] = None


class ReviewOut(OrmModel):
    id: str
    org_id: str
    year: int
    title: str
    scheduled_on: Optional[date] = None
    status: str
    notes: Optional[str] = None
    created_at: Optional[datetime] = None


class ProcessIn(BaseModel):
    name: str
    document_number: Optional[str] = None
    iso_clause: Optional[str] = None
    owner: Optional[str] = None
    prepared_by: Optional[str] = None
    core_team: Optional[str] = None
    customer: Optional[str] = None
    revision: int = 0
    effective_date: Optional[date] = None
    revision_date: Optional[date] = None
    customer_approval_date: Optional[date] = None
    status: str = "draft"
    description: Optional[str] = None


class ProcessOut(OrmModel):
    id: str
    org_id: str
    name: str
    document_number: Optional[str] = None
    iso_clause: Optional[str] = None
    owner: Optional[str] = None
    prepared_by: Optional[str] = None
    core_team: Optional[str] = None
    customer: Optional[str] = None
    revision: int
    effective_date: Optional[date] = None
    revision_date: Optional[date] = None
    customer_approval_date: Optional[date] = None
    status: str
    description: Optional[str] = None
    created_at: Optional[datetime] = None


class CustomerRequirementIn(BaseModel):
    customer: str
    ref: Optional[str] = None
    description: Optional[str] = None
    status: str = "determined"
    clause_code: Optional[str] = None
    standard_code: str = "ISO 9001:2026"


class CustomerRequirementOut(OrmModel):
    id: str
    org_id: str
    standard_code: Optional[str] = None
    customer: str
    ref: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    clause_code: Optional[str] = None
    created_at: Optional[datetime] = None


class DesignProjectIn(BaseModel):
    title: str
    product_service: Optional[str] = None
    stage: Optional[str] = None
    lead: Optional[str] = None
    status: str = "planning"
    description: Optional[str] = None
    clause_code: Optional[str] = None
    standard_code: str = "ISO 9001:2026"


class DesignProjectOut(OrmModel):
    id: str
    org_id: str
    standard_code: Optional[str] = None
    title: str
    product_service: Optional[str] = None
    stage: Optional[str] = None
    lead: Optional[str] = None
    status: Optional[str] = None
    description: Optional[str] = None
    clause_code: Optional[str] = None
    created_at: Optional[datetime] = None


class ProductionOrderIn(BaseModel):
    order_ref: str
    product_service: str
    quantity: Optional[str] = None
    planned_date: Optional[date] = None
    status: str = "planned"
    identification: Optional[str] = None
    preservation: Optional[str] = None
    clause_code: Optional[str] = None
    standard_code: str = "ISO 9001:2026"


class ProductionOrderOut(OrmModel):
    id: str
    org_id: str
    standard_code: Optional[str] = None
    order_ref: str
    product_service: str
    quantity: Optional[str] = None
    planned_date: Optional[date] = None
    status: Optional[str] = None
    identification: Optional[str] = None
    preservation: Optional[str] = None
    clause_code: Optional[str] = None
    created_at: Optional[datetime] = None


class ReleaseRecordIn(BaseModel):
    release_ref: str
    item_ref: str
    criteria: Optional[str] = None
    decision: str = "released"
    released_by: Optional[str] = None
    release_date: Optional[date] = None
    clause_code: Optional[str] = None
    standard_code: str = "ISO 9001:2026"


class ReleaseRecordOut(OrmModel):
    id: str
    org_id: str
    standard_code: Optional[str] = None
    release_ref: str
    item_ref: str
    criteria: Optional[str] = None
    decision: Optional[str] = None
    released_by: Optional[str] = None
    release_date: Optional[date] = None
    clause_code: Optional[str] = None
    created_at: Optional[datetime] = None
