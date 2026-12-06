from __future__ import annotations

import io
import zipfile
from datetime import date, datetime
from typing import Optional
from xml.sax.saxutils import escape

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app import standards
from app.crud_factory import crud_router
from app.database import get_db
from app.models import (
    AbmsProcess,
    AuditAssessment,
    AuditEvidence,
    AuditFinding,
    AuditRequirement,
    AuditReport,
    AuditCell,
    AuditProcess,
    CustomerRequirement,
    DesignProject,
    Feedback,
    Instrument,
    InterestedParty,
    IsoClause,
    ManagementReview,
    Objective,
    Opportunity,
    OpportunityAction,
    Personnel,
    Policy,
    PolicyRevision,
    ProductionOrder,
    ReleaseRecord,
    Risk,
    StandardClause,
    Supplier,
    ObjectiveResult,
    OrganizationalIssue,
)
from app.routers.core import get_org
from app.schemas import (
    AuditAssessmentIn,
    CustomerRequirementIn,
    CustomerRequirementOut,
    DesignProjectIn,
    DesignProjectOut,
    AuditAssessmentOut,
    AuditEvidenceIn,
    AuditEvidenceOut,
    AuditFindingIn,
    AuditFindingOut,
    AuditReportIn,
    AuditReportOut,
    AuditRequirementIn,
    AuditRequirementOut,
    ClauseOut,
    FeedbackIn,
    FeedbackOut,
    InstrumentIn,
    InstrumentOut,
    ObjectiveIn,
    ObjectiveOut,
    ObjectiveResultIn,
    ObjectiveResultOut,
    OpportunityIn,
    OpportunityOut,
    OpportunityActionIn,
    OpportunityActionOut,
    PartyIn,
    PartyOut,
    IssueIn,
    IssueOut,
    PersonnelIn,
    PersonnelOut,
    PolicyIn,
    PolicyOut,
    PolicyRevisionOut,
    ProcessIn,
    ProductionOrderIn,
    ProductionOrderOut,
    ProcessOut,
    ReleaseRecordIn,
    ReleaseRecordOut,
    ReviewIn,
    ReviewOut,
    RiskIn,
    RiskOut,
    SupplierIn,
    SupplierOut,
)

router = APIRouter()


def _parse_date(value):
    if not value or isinstance(value, date):
        return value
    return date.fromisoformat(value)


def _parse_datetime(value):
    if not value or isinstance(value, datetime):
        return value
    return datetime.fromisoformat(value)

router.include_router(
    crud_router(prefix="/policies", tags=["policy"], model=Policy, schema_in=PolicyIn, schema_out=PolicyOut)
)
router.include_router(
    crud_router(prefix="/objectives", tags=["policy"], model=Objective, schema_in=ObjectiveIn, schema_out=ObjectiveOut)
)
router.include_router(
    crud_router(prefix="/parties", tags=["policy"], model=InterestedParty, schema_in=PartyIn, schema_out=PartyOut)
)
router.include_router(
    crud_router(prefix="/risks", tags=["policy"], model=Risk, schema_in=RiskIn, schema_out=RiskOut)
)
router.include_router(
    crud_router(
        prefix="/opportunities", tags=["policy"], model=Opportunity, schema_in=OpportunityIn, schema_out=OpportunityOut
    )
)
router.include_router(
    crud_router(
        prefix="/instruments", tags=["calibration"], model=Instrument, schema_in=InstrumentIn, schema_out=InstrumentOut
    )
)
router.include_router(
    crud_router(prefix="/suppliers", tags=["suppliers"], model=Supplier, schema_in=SupplierIn, schema_out=SupplierOut)
)
router.include_router(
    crud_router(prefix="/personnel", tags=["hr"], model=Personnel, schema_in=PersonnelIn, schema_out=PersonnelOut)
)
router.include_router(
    crud_router(prefix="/feedback", tags=["customer"], model=Feedback, schema_in=FeedbackIn, schema_out=FeedbackOut)
)
router.include_router(
    crud_router(prefix="/reviews", tags=["management-review"], model=ManagementReview, schema_in=ReviewIn, schema_out=ReviewOut)
)
router.include_router(
    crud_router(prefix="/processes", tags=["process-control"], model=AbmsProcess, schema_in=ProcessIn, schema_out=ProcessOut)
)
# ISO 9001 QMS operation modules (§8.2–8.6)
router.include_router(
    crud_router(prefix="/customer-requirements", tags=["qms"], model=CustomerRequirement, schema_in=CustomerRequirementIn, schema_out=CustomerRequirementOut)
)
router.include_router(
    crud_router(prefix="/design-projects", tags=["qms"], model=DesignProject, schema_in=DesignProjectIn, schema_out=DesignProjectOut)
)
router.include_router(
    crud_router(prefix="/production-orders", tags=["qms"], model=ProductionOrder, schema_in=ProductionOrderIn, schema_out=ProductionOrderOut)
)
router.include_router(
    crud_router(prefix="/releases", tags=["qms"], model=ReleaseRecord, schema_in=ReleaseRecordIn, schema_out=ReleaseRecordOut)
)


@router.get("/clauses", response_model=list[ClauseOut], tags=["core"])
def list_clauses(standard: str = standards.DEFAULT_STANDARD, db: Session = Depends(get_db)):
    standards.ensure_standard_clauses(db)
    return (
        db.query(StandardClause)
        .filter(StandardClause.standard_code == standard)
        .order_by(StandardClause.code)
        .all()
    )


@router.get("/policies")
def list_policies_unscoped(db: Session = Depends(get_db)):
    org = get_org(db)
    return db.query(Policy).filter(Policy.org_id == org.id).order_by(Policy.created_at.desc()).all()


# Override org_id query param convenience: frontend calls without org_id.
# The factory uses org_id as a required query param. Wrapper routes below hide that.

def _list(model, db: Session):
    org = get_org(db)
    return db.query(model).filter(model.org_id == org.id).order_by(model.created_at.desc()).all()


simple = APIRouter(tags=["modules"])


@simple.get("/v1/policies", response_model=list[PolicyOut])
def policies(db: Session = Depends(get_db)):
    return _list(Policy, db)


@simple.post("/v1/policies", response_model=PolicyOut)
def create_policy(payload: PolicyIn, db: Session = Depends(get_db)):
    row = Policy(org_id=get_org(db).id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.put("/v1/policies/{item_id}", response_model=PolicyOut)
def update_policy(item_id: str, payload: PolicyIn, db: Session = Depends(get_db)):
    row = db.get(Policy, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Policy not found")
    snapshot = {key: getattr(row, key) for key in payload.model_dump().keys()}
    db.add(PolicyRevision(policy_id=row.id, version=row.version, changed_by="current user", snapshot=snapshot))
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/policies/{item_id}/history", response_model=list[PolicyRevisionOut])
def policy_history(item_id: str, db: Session = Depends(get_db)):
    row = db.get(Policy, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Policy not found")
    return db.query(PolicyRevision).filter(PolicyRevision.policy_id == item_id).order_by(PolicyRevision.created_at.desc()).all()


@simple.delete("/v1/policies/{item_id}")
def delete_policy(item_id: str, db: Session = Depends(get_db)):
    row = db.get(Policy, item_id)
    if row:
        db.delete(row)
        db.commit()
    return {"ok": True}


@simple.get("/v1/objectives", response_model=list[ObjectiveOut])
def objectives(db: Session = Depends(get_db)):
    return _list(Objective, db)


@simple.post("/v1/objectives", response_model=ObjectiveOut)
def create_objective(payload: ObjectiveIn, db: Session = Depends(get_db)):
    data = payload.model_dump()
    if not data.get("objective_code"):
        n = db.query(Objective).filter(Objective.org_id == get_org(db).id).count() + 1
        data["objective_code"] = f"OBJ-{n:03d}"
    row = Objective(org_id=get_org(db).id, **data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.put("/v1/objectives/{item_id}", response_model=ObjectiveOut)
def update_objective(item_id: str, payload: ObjectiveIn, db: Session = Depends(get_db)):
    row = db.get(Objective, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Objective not found")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/objectives/{item_id}/results", response_model=list[ObjectiveResultOut])
def objective_results(item_id: str, db: Session = Depends(get_db)):
    row = db.get(Objective, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Objective not found")
    return db.query(ObjectiveResult).filter(ObjectiveResult.objective_id == item_id).order_by(ObjectiveResult.period.asc()).all()


@simple.post("/v1/objectives/{item_id}/results", response_model=ObjectiveResultOut)
def add_objective_result(item_id: str, payload: ObjectiveResultIn, db: Session = Depends(get_db)):
    row = db.get(Objective, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Objective not found")
    result = ObjectiveResult(objective_id=item_id, **payload.model_dump())
    row.current_value = payload.actual_value
    row.status = payload.status
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


@simple.get("/v1/parties", response_model=list[PartyOut])
def parties(db: Session = Depends(get_db)):
    return _list(InterestedParty, db)


@simple.post("/v1/parties", response_model=PartyOut)
def create_party(payload: PartyIn, db: Session = Depends(get_db)):
    row = InterestedParty(org_id=get_org(db).id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.put("/v1/parties/{item_id}", response_model=PartyOut)
def update_party(item_id: str, payload: PartyIn, db: Session = Depends(get_db)):
    row = db.get(InterestedParty, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Interested party not found")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/issues", response_model=list[IssueOut])
def issues(db: Session = Depends(get_db)):
    return _list(OrganizationalIssue, db)


@simple.post("/v1/issues", response_model=IssueOut)
def create_issue(payload: IssueIn, db: Session = Depends(get_db)):
    data = payload.model_dump()
    if not data.get("issue_code"):
        n = db.query(OrganizationalIssue).filter(OrganizationalIssue.org_id == get_org(db).id).count() + 1
        data["issue_code"] = f"ISS-{n:03d}"
    row = OrganizationalIssue(org_id=get_org(db).id, **data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.put("/v1/issues/{item_id}", response_model=IssueOut)
def update_issue(item_id: str, payload: IssueIn, db: Session = Depends(get_db)):
    row = db.get(OrganizationalIssue, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Organizational issue not found")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/risks", response_model=list[RiskOut])
def risks(db: Session = Depends(get_db)):
    return _list(Risk, db)


@simple.post("/v1/risks", response_model=RiskOut)
def create_risk(payload: RiskIn, db: Session = Depends(get_db)):
    data = payload.model_dump()
    if not data.get("risk_code"):
        n = db.query(Risk).filter(Risk.org_id == get_org(db).id).count() + 1
        data["risk_code"] = f"R-{n:03d}"
    data["inherent_score"] = (data.get("inherent_likelihood") or 0) * (data.get("inherent_impact") or 0) or None
    data["residual_score"] = (data.get("residual_likelihood") or 0) * (data.get("residual_impact") or 0) or None
    row = Risk(org_id=get_org(db).id, **data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.put("/v1/risks/{item_id}", response_model=RiskOut)
def update_risk(item_id: str, payload: RiskIn, db: Session = Depends(get_db)):
    row = db.get(Risk, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Risk not found")
    data = payload.model_dump()
    data["inherent_score"] = (data.get("inherent_likelihood") or 0) * (data.get("inherent_impact") or 0) or None
    data["residual_score"] = (data.get("residual_likelihood") or 0) * (data.get("residual_impact") or 0) or None
    for key, value in data.items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/opportunities", response_model=list[OpportunityOut])
def opportunities(db: Session = Depends(get_db)):
    return _list(Opportunity, db)


@simple.post("/v1/opportunities", response_model=OpportunityOut)
def create_opportunity(payload: OpportunityIn, db: Session = Depends(get_db)):
    data = payload.model_dump()
    if not data.get("opportunity_code"):
        n = db.query(Opportunity).filter(Opportunity.org_id == get_org(db).id).count() + 1
        data["opportunity_code"] = f"OP-{n:03d}"
    row = Opportunity(org_id=get_org(db).id, **data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.put("/v1/opportunities/{item_id}", response_model=OpportunityOut)
def update_opportunity(item_id: str, payload: OpportunityIn, db: Session = Depends(get_db)):
    row = db.get(Opportunity, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Opportunity not found")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/opportunities/{item_id}/actions", response_model=list[OpportunityActionOut])
def opportunity_actions(item_id: str, db: Session = Depends(get_db)):
    row = db.get(Opportunity, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Opportunity not found")
    return db.query(OpportunityAction).filter(OpportunityAction.opportunity_id == item_id).order_by(OpportunityAction.created_at.desc()).all()


@simple.post("/v1/opportunities/{item_id}/actions", response_model=OpportunityActionOut)
def add_opportunity_action(item_id: str, payload: OpportunityActionIn, db: Session = Depends(get_db)):
    row = db.get(Opportunity, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Opportunity not found")
    action = OpportunityAction(opportunity_id=item_id, **payload.model_dump())
    db.add(action)
    db.commit()
    db.refresh(action)
    return action


@simple.get("/v1/instruments", response_model=list[InstrumentOut])
def instruments(db: Session = Depends(get_db)):
    return _list(Instrument, db)


@simple.post("/v1/instruments", response_model=InstrumentOut)
def create_instrument(payload: InstrumentIn, db: Session = Depends(get_db)):
    row = Instrument(org_id=get_org(db).id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/suppliers", response_model=list[SupplierOut])
def suppliers(db: Session = Depends(get_db)):
    return _list(Supplier, db)


@simple.post("/v1/suppliers", response_model=SupplierOut)
def create_supplier(payload: SupplierIn, db: Session = Depends(get_db)):
    row = Supplier(org_id=get_org(db).id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.delete("/v1/suppliers/{item_id}")
def delete_supplier(item_id: str, db: Session = Depends(get_db)):
    row = db.get(Supplier, item_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Not found")
    db.delete(row)
    db.commit()
    return {"ok": True}


@simple.get("/v1/personnel", response_model=list[PersonnelOut])
def personnel(db: Session = Depends(get_db)):
    return _list(Personnel, db)


@simple.post("/v1/personnel", response_model=PersonnelOut)
def create_personnel(payload: PersonnelIn, db: Session = Depends(get_db)):
    row = Personnel(org_id=get_org(db).id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/feedback", response_model=list[FeedbackOut])
def feedback(db: Session = Depends(get_db)):
    return _list(Feedback, db)


@simple.post("/v1/feedback", response_model=FeedbackOut)
def create_feedback(payload: FeedbackIn, db: Session = Depends(get_db)):
    row = Feedback(org_id=get_org(db).id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/reviews", response_model=list[ReviewOut])
def reviews(year: Optional[int] = None, db: Session = Depends(get_db)):
    org = get_org(db)
    q = db.query(ManagementReview).filter(ManagementReview.org_id == org.id)
    if year:
        q = q.filter(ManagementReview.year == year)
    return q.order_by(ManagementReview.created_at.desc()).all()


@simple.post("/v1/reviews", response_model=ReviewOut)
def create_review(payload: ReviewIn, db: Session = Depends(get_db)):
    row = ManagementReview(org_id=get_org(db).id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/processes", response_model=list[ProcessOut])
def processes(db: Session = Depends(get_db)):
    return _list(AbmsProcess, db)


@simple.post("/v1/processes", response_model=ProcessOut)
def create_process(payload: ProcessIn, db: Session = Depends(get_db)):
    row = AbmsProcess(org_id=get_org(db).id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/audit-planning")
def audit_planning(db: Session = Depends(get_db)):
    org = get_org(db)
    rows = db.query(AuditProcess).filter(AuditProcess.org_id == org.id).order_by(AuditProcess.created_at.desc()).all()
    return [
        {
            "id": row.id,
            "audit_number": row.audit_number or row.name,
            "organization": row.organization or "Unassigned",
            "standard": row.standard or "ISO 37001:2025",
            "audit_type": row.audit_type or "Internal Audit",
            "objective": row.objective or "",
            "criteria": row.criteria or "",
            "start_date": row.start_date.isoformat() if row.start_date else None,
            "end_date": row.end_date.isoformat() if row.end_date else None,
            "opening_meeting": row.opening_meeting.isoformat() if row.opening_meeting else None,
            "closing_meeting": row.closing_meeting.isoformat() if row.closing_meeting else None,
            "report_due_date": row.report_due_date.isoformat() if row.report_due_date else None,
            "lead_auditor": row.lead_auditor or "Unassigned",
            "status": row.status or "draft",
            "scope": row.scope or "",
            "scope_statement": row.scope_statement or "",
            "locations": row.locations or [],
            "functions": row.functions or [],
            "activities": row.activities or [],
            "processes": row.processes or [],
            "created_at": row.created_at.isoformat() if row.created_at else None,
        }
        for row in rows
    ]


@simple.get("/v1/audit-planning/{audit_id}/requirements", response_model=list[AuditRequirementOut])
def audit_requirements(audit_id: str, db: Session = Depends(get_db)):
    org = get_org(db)
    process = db.get(AuditProcess, audit_id)
    if not process or process.org_id != org.id:
        raise HTTPException(404, "Audit plan not found")
    rows = db.query(AuditRequirement).filter(AuditRequirement.process_id == process.id).order_by(AuditRequirement.code.asc()).all()
    return rows


@simple.post("/v1/audit-planning/{audit_id}/requirements", response_model=AuditRequirementOut)
def create_audit_requirement(audit_id: str, payload: AuditRequirementIn, db: Session = Depends(get_db)):
    org = get_org(db)
    process = db.get(AuditProcess, audit_id)
    if not process or process.org_id != org.id:
        raise HTTPException(404, "Audit plan not found")
    row = AuditRequirement(process_id=process.id, org_id=org.id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/audit-requirements/{requirement_id}/assessment", response_model=AuditAssessmentOut)
def audit_requirement_assessment(requirement_id: str, db: Session = Depends(get_db)):
    org = get_org(db)
    requirement = db.get(AuditRequirement, requirement_id)
    if not requirement or requirement.org_id != org.id:
        raise HTTPException(404, "Audit requirement not found")
    row = db.query(AuditAssessment).filter(AuditAssessment.requirement_id == requirement_id).order_by(AuditAssessment.created_at.desc()).first()
    if row is None:
        row = AuditAssessment(requirement_id=requirement_id, result="not_started")
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


@simple.post("/v1/audit-requirements/{requirement_id}/assessment", response_model=AuditAssessmentOut)
def create_audit_assessment(requirement_id: str, payload: AuditAssessmentIn, db: Session = Depends(get_db)):
    org = get_org(db)
    requirement = db.get(AuditRequirement, requirement_id)
    if not requirement or requirement.org_id != org.id:
        raise HTTPException(404, "Audit requirement not found")
    row = db.query(AuditAssessment).filter(AuditAssessment.requirement_id == requirement_id).order_by(AuditAssessment.created_at.desc()).first()
    if row is None:
        row = AuditAssessment(requirement_id=requirement_id)
        db.add(row)
    for key, value in payload.model_dump().items():
        if value is not None:
            setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/audit-assessments/{assessment_id}/evidence", response_model=list[AuditEvidenceOut])
def audit_assessment_evidence(assessment_id: str, db: Session = Depends(get_db)):
    org = get_org(db)
    assessment = db.get(AuditAssessment, assessment_id)
    if not assessment:
        raise HTTPException(404, "Audit assessment not found")
    requirement = db.get(AuditRequirement, assessment.requirement_id)
    if not requirement or requirement.org_id != org.id:
        raise HTTPException(404, "Audit assessment not found")
    return db.query(AuditEvidence).filter(AuditEvidence.assessment_id == assessment_id).order_by(AuditEvidence.created_at.desc()).all()


@simple.post("/v1/audit-assessments/{assessment_id}/evidence", response_model=AuditEvidenceOut)
def add_audit_evidence(assessment_id: str, payload: AuditEvidenceIn, db: Session = Depends(get_db)):
    org = get_org(db)
    assessment = db.get(AuditAssessment, assessment_id)
    if not assessment:
        raise HTTPException(404, "Audit assessment not found")
    requirement = db.get(AuditRequirement, assessment.requirement_id)
    if not requirement or requirement.org_id != org.id:
        raise HTTPException(404, "Audit assessment not found")
    data = payload.model_dump()
    data.pop("audit_id", None)
    row = AuditEvidence(assessment_id=assessment_id, audit_id=requirement.process_id, **data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/audit-findings", response_model=list[AuditFindingOut])
def audit_findings(db: Session = Depends(get_db)):
    org = get_org(db)
    return db.query(AuditFinding).filter(AuditFinding.org_id == org.id).order_by(AuditFinding.created_at.desc()).all()


@simple.post("/v1/audit-findings", response_model=AuditFindingOut)
def create_audit_finding(payload: AuditFindingIn, db: Session = Depends(get_db)):
    org = get_org(db)
    data = payload.model_dump()
    if data.get("audit_id"):
        audit = db.get(AuditProcess, data["audit_id"])
        if not audit or audit.org_id != org.id:
            raise HTTPException(404, "Audit not found")
    if data.get("requirement_id"):
        requirement = db.get(AuditRequirement, data["requirement_id"])
        if not requirement or requirement.org_id != org.id:
            raise HTTPException(404, "Audit requirement not found")
    row = AuditFinding(org_id=org.id, **data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def _audit_by_identifier(audit_id: str, db: Session):
    org = get_org(db)
    row = db.query(AuditProcess).filter(AuditProcess.org_id == org.id, AuditProcess.id == audit_id).first()
    if not row:
        row = db.query(AuditProcess).filter(AuditProcess.org_id == org.id, AuditProcess.audit_number == audit_id).first()
    if not row:
        raise HTTPException(404, "Audit not found")
    return row


@simple.get("/v1/audit-evidence/{audit_id}", response_model=list[AuditEvidenceOut])
def list_audit_evidence(
    audit_id: str,
    evidence_type: Optional[str] = None,
    clause: Optional[str] = None,
    process: Optional[str] = None,
    auditor: Optional[str] = None,
    db: Session = Depends(get_db),
):
    audit = _audit_by_identifier(audit_id, db)
    requirement_ids = [row.id for row in db.query(AuditRequirement).filter(AuditRequirement.process_id == audit.id).all()]
    assessment_ids = [row.id for row in db.query(AuditAssessment).filter(AuditAssessment.requirement_id.in_(requirement_ids)).all()] if requirement_ids else []
    query = db.query(AuditEvidence).filter(or_(AuditEvidence.audit_id == audit.id, AuditEvidence.assessment_id.in_(assessment_ids)))
    if evidence_type:
        query = query.filter(AuditEvidence.evidence_type == evidence_type)
    if clause:
        query = query.filter(AuditEvidence.clause_code == clause)
    if process:
        query = query.filter(AuditEvidence.process == process)
    if auditor:
        query = query.filter(AuditEvidence.collected_by == auditor)
    return query.order_by(AuditEvidence.created_at.desc()).all()


@simple.post("/v1/audit-evidence/{audit_id}", response_model=AuditEvidenceOut)
def create_audit_evidence(audit_id: str, payload: AuditEvidenceIn, db: Session = Depends(get_db)):
    audit = _audit_by_identifier(audit_id, db)
    data = payload.model_dump()
    data.pop("audit_id", None)
    assessment_id = data.get("assessment_id")
    if assessment_id:
        assessment = db.get(AuditAssessment, assessment_id)
        if not assessment:
            raise HTTPException(404, "Audit assessment not found")
        requirement = db.get(AuditRequirement, assessment.requirement_id)
        if not requirement or requirement.process_id != audit.id:
            raise HTTPException(400, "Assessment is not part of this audit")
    row = AuditEvidence(audit_id=audit.id, **data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/audit-findings/{audit_id}", response_model=list[AuditFindingOut])
def list_audit_findings(audit_id: str, db: Session = Depends(get_db)):
    audit = _audit_by_identifier(audit_id, db)
    return db.query(AuditFinding).filter(AuditFinding.org_id == audit.org_id, AuditFinding.audit_id == audit.id).order_by(AuditFinding.created_at.desc()).all()


@simple.post("/v1/audit-findings/{audit_id}", response_model=AuditFindingOut)
def create_audit_finding_for_audit(audit_id: str, payload: AuditFindingIn, db: Session = Depends(get_db)):
    audit = _audit_by_identifier(audit_id, db)
    data = payload.model_dump()
    data["audit_id"] = audit.id
    if data.get("requirement_id"):
        requirement = db.get(AuditRequirement, data["requirement_id"])
        if not requirement or requirement.process_id != audit.id:
            raise HTTPException(400, "Requirement is not part of this audit")
    row = AuditFinding(org_id=audit.org_id, **data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@simple.get("/v1/audit-report/{audit_id}")
def audit_report_readiness(audit_id: str, db: Session = Depends(get_db)):
    audit = _audit_by_identifier(audit_id, db)
    requirements = db.query(AuditRequirement).filter(AuditRequirement.process_id == audit.id).all()
    assessments = db.query(AuditAssessment).filter(AuditAssessment.requirement_id.in_([row.id for row in requirements])).all() if requirements else []
    evidence = db.query(AuditEvidence).filter(AuditEvidence.audit_id == audit.id).all()
    findings = db.query(AuditFinding).filter(AuditFinding.audit_id == audit.id).all()
    assessed = [row for row in assessments if row.result not in ("not_started", "not assessed")]
    report = db.query(AuditReport).filter(AuditReport.process_id == audit.id).order_by(AuditReport.created_at.desc()).first()
    return {
        "audit": {"id": audit.id, "audit_number": audit.audit_number or audit.name, "organization": audit.organization or "Unassigned", "standard": audit.standard or "ISO 37001:2025", "start_date": audit.start_date, "end_date": audit.end_date, "scope": audit.scope_statement or audit.scope or "", "lead_auditor": audit.lead_auditor or "Unassigned", "processes": audit.processes or []},
        "readiness": {"audit_information": bool(audit.audit_number and audit.organization), "scope": bool(audit.scope or audit.scope_statement), "team": bool(audit.lead_auditor), "processes": bool(audit.processes), "checklist": bool(requirements) and len(assessed) == len(requirements), "evidence": bool(evidence), "findings": all(bool(row.title and (row.objective_evidence or row.description)) for row in findings)},
        "stats": {"total_requirements": len(requirements), "assessed": len(assessed), "conforming": sum(row.result == "conforming" for row in assessments), "nonconforming": sum(row.result == "nonconforming" for row in assessments), "observations": sum(row.result == "observation" for row in assessments), "ofi": sum(row.result == "ofi" for row in assessments), "na": sum(row.result == "n/a" for row in assessments), "evidence": len(evidence), "findings": len(findings)},
        "report": report,
    }


@simple.post("/v1/audit-report/{audit_id}", response_model=AuditReportOut)
def save_audit_report(audit_id: str, payload: AuditReportIn, db: Session = Depends(get_db)):
    audit = _audit_by_identifier(audit_id, db)
    report = db.query(AuditReport).filter(AuditReport.process_id == audit.id).order_by(AuditReport.created_at.desc()).first()
    if report is None:
        report = AuditReport(org_id=audit.org_id, process_id=audit.id, report_no=audit.audit_number or audit.name, title=f"{audit.organization or 'Audit'} Report")
        db.add(report)
    for key, value in payload.model_dump().items():
        setattr(report, key, value)
    db.commit()
    db.refresh(report)
    return report


def _docx_paragraph(text: str, style: str = "BodyText", bold: bool = False) -> str:
    value = escape(str(text or ""))
    run_properties = "<w:rPr><w:b/></w:rPr>" if bold else ""
    return f"<w:p><w:pPr><w:pStyle w:val=\"{style}\"/></w:pPr><w:r>{run_properties}<w:t xml:space=\"preserve\">{value}</w:t></w:r></w:p>"


@simple.get("/v1/audit-report/{audit_id}/docx")
def download_audit_report_docx(audit_id: str, db: Session = Depends(get_db)):
    audit = _audit_by_identifier(audit_id, db)
    requirements = db.query(AuditRequirement).filter(AuditRequirement.process_id == audit.id).all()
    requirement_ids = [row.id for row in requirements]
    assessments = db.query(AuditAssessment).filter(AuditAssessment.requirement_id.in_(requirement_ids)).all() if requirement_ids else []
    evidence = db.query(AuditEvidence).filter(AuditEvidence.audit_id == audit.id).all()
    findings = db.query(AuditFinding).filter(AuditFinding.audit_id == audit.id).all()
    report = db.query(AuditReport).filter(AuditReport.process_id == audit.id).order_by(AuditReport.created_at.desc()).first()
    conclusion = report.conclusion if report and report.conclusion else "The audit conclusion requires auditor review and approval."

    paragraphs = [
        _docx_paragraph("AUDIT REPORT", "Title", True),
        _docx_paragraph(audit.organization or "Audit workspace", "Subtitle", True),
        _docx_paragraph(audit.standard or "ISO 37001:2025", "Subtitle"),
        _docx_paragraph(f"Audit No: {audit.audit_number or audit.name}"),
        _docx_paragraph(f"Audit Dates: {audit.start_date or '—'} to {audit.end_date or '—'}"),
        _docx_paragraph(f"Lead Auditor: {audit.lead_auditor or 'Unassigned'}"),
        _docx_paragraph("1. Audit Information", "Heading1", True),
        _docx_paragraph(f"Audit type: {audit.audit_type or 'Internal Audit'}"),
        _docx_paragraph(f"Objective: {audit.objective or '—'}"),
        _docx_paragraph(f"Criteria: {audit.criteria or '—'}"),
        _docx_paragraph("2. Scope", "Heading1", True),
        _docx_paragraph(audit.scope_statement or audit.scope or "—"),
        _docx_paragraph(f"Processes: {', '.join(audit.processes or []) or '—'}"),
        _docx_paragraph("3. Audit Results", "Heading1", True),
        _docx_paragraph(f"Requirements assessed: {sum(row.result not in ('not_started', 'not assessed') for row in assessments)} of {len(requirements)}"),
        _docx_paragraph(f"Conforming: {sum(row.result == 'conforming' for row in assessments)} | Nonconforming: {sum(row.result == 'nonconforming' for row in assessments)} | Observations: {sum(row.result == 'observation' for row in assessments)} | OFI: {sum(row.result == 'ofi' for row in assessments)} | N/A: {sum(row.result == 'n/a' for row in assessments)}"),
        _docx_paragraph("4. Evidence Summary", "Heading1", True),
        _docx_paragraph(f"Evidence records: {len(evidence)}"),
        _docx_paragraph("5. Findings", "Heading1", True),
        _docx_paragraph(f"Findings captured: {len(findings)}"),
    ]
    for finding in findings:
        paragraphs.extend([
            _docx_paragraph(f"{finding.title} ({finding.finding_type})", "Heading2", True),
            _docx_paragraph(f"Clause: {finding.clause_code or '—'} | Process: {finding.process or '—'} | Status: {finding.status}"),
            _docx_paragraph(f"Requirement / Criterion: {finding.criterion or '—'}"),
            _docx_paragraph(f"Objective Evidence: {finding.objective_evidence or '—'}"),
            _docx_paragraph(f"Statement of Nonconformity: {finding.statement_of_nonconformity or '—'}"),
        ])
    paragraphs.extend([_docx_paragraph("6. Conclusion", "Heading1", True), _docx_paragraph(conclusion)])

    document_xml = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>{''.join(paragraphs)}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>'''
    content_types = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'''
    relationships = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'''
    document_relationships = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'''
    styles = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/><w:color w:val="243447"/><w:sz w:val="21"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:styleId="BodyText"><w:name w:val="Body Text"/><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/><w:color w:val="243447"/><w:sz w:val="21"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="BodyText"/><w:pPr><w:jc w:val="center"/><w:spacing w:after="180"/></w:pPr><w:rPr><w:color w:val="123653"/><w:sz w:val="34"/><w:b/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="BodyText"/><w:pPr><w:jc w:val="center"/><w:spacing w:after="100"/></w:pPr><w:rPr><w:color w:val="0D7895"/><w:sz w:val="25"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="Heading 1"/><w:basedOn w:val="BodyText"/><w:pPr><w:spacing w:before="260" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:color w:val="0D4D72"/><w:sz w:val="26"/><w:b/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="Heading 2"/><w:basedOn w:val="BodyText"/><w:pPr><w:spacing w:before="180" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:color w:val="254C62"/><w:sz w:val="23"/><w:b/></w:rPr></w:style>
</w:styles>'''
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", content_types)
        archive.writestr("_rels/.rels", relationships)
        archive.writestr("word/document.xml", document_xml)
        archive.writestr("word/_rels/document.xml.rels", document_relationships)
        archive.writestr("word/styles.xml", styles)
    filename = f"{audit.audit_number or audit.name}-report.docx"
    return Response(content=buffer.getvalue(), media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document", headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@simple.post("/v1/audit-planning")
def create_audit_planning(payload: dict, db: Session = Depends(get_db)):
    org = get_org(db)
    year = payload.get("year") or 2026
    row = AuditProcess(
        org_id=org.id,
        year=year,
        name=payload.get("name") or payload.get("audit_number") or "Audit Plan",
        audit_number=payload.get("audit_number"),
        organization=payload.get("organization"),
        standard=payload.get("standard"),
        audit_type=payload.get("audit_type"),
        objective=payload.get("objective"),
        criteria=payload.get("criteria"),
        start_date=_parse_date(payload.get("start_date")),
        end_date=_parse_date(payload.get("end_date")),
        opening_meeting=_parse_datetime(payload.get("opening_meeting")),
        closing_meeting=_parse_datetime(payload.get("closing_meeting")),
        report_due_date=_parse_date(payload.get("report_due_date")),
        scope=payload.get("scope"),
        scope_statement=payload.get("scope_statement"),
        locations=payload.get("locations") or [],
        functions=payload.get("functions") or [],
        activities=payload.get("activities") or [],
        lead_auditor=payload.get("lead_auditor"),
        auditors=payload.get("auditors") or [],
        technical_experts=payload.get("technical_experts") or [],
        observers=payload.get("observers") or [],
        status=payload.get("status") or "draft",
        processes=payload.get("processes") or [],
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "status": row.status, "audit_number": row.audit_number or row.name}


@simple.put("/v1/audit-planning/{audit_id}")
def update_audit_planning(audit_id: str, payload: dict, db: Session = Depends(get_db)):
    org = get_org(db)
    row = db.get(AuditProcess, audit_id)
    if not row or row.org_id != org.id:
        raise HTTPException(404, "Audit plan not found")

    row.year = payload.get("year") or row.year
    row.name = payload.get("name") or payload.get("audit_number") or row.name
    row.audit_number = payload.get("audit_number")
    row.organization = payload.get("organization")
    row.standard = payload.get("standard")
    row.audit_type = payload.get("audit_type")
    row.objective = payload.get("objective")
    row.criteria = payload.get("criteria")
    row.start_date = _parse_date(payload.get("start_date"))
    row.end_date = _parse_date(payload.get("end_date"))
    row.opening_meeting = _parse_datetime(payload.get("opening_meeting"))
    row.closing_meeting = _parse_datetime(payload.get("closing_meeting"))
    row.report_due_date = _parse_date(payload.get("report_due_date"))
    row.scope = payload.get("scope")
    row.scope_statement = payload.get("scope_statement")
    row.locations = payload.get("locations") or []
    row.functions = payload.get("functions") or []
    row.activities = payload.get("activities") or []
    row.lead_auditor = payload.get("lead_auditor")
    row.auditors = payload.get("auditors") or []
    row.technical_experts = payload.get("technical_experts") or []
    row.observers = payload.get("observers") or []
    row.processes = payload.get("processes") or []
    row.status = payload.get("status") or row.status
    db.commit()
    db.refresh(row)
    return {"id": row.id, "status": row.status, "audit_number": row.audit_number or row.name}


@simple.post("/v1/audit-planning/{audit_id}/duplicate")
def duplicate_audit_planning(audit_id: str, db: Session = Depends(get_db)):
    row = db.get(AuditProcess, audit_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Audit plan not found")
    duplicate = AuditProcess(
        org_id=row.org_id,
        year=row.year,
        name=f"{row.name} Copy",
        audit_number=row.audit_number,
        organization=row.organization,
        standard=row.standard,
        audit_type=row.audit_type,
        objective=row.objective,
        criteria=row.criteria,
        start_date=row.start_date,
        end_date=row.end_date,
        opening_meeting=row.opening_meeting,
        closing_meeting=row.closing_meeting,
        report_due_date=row.report_due_date,
        scope=row.scope,
        scope_statement=row.scope_statement,
        locations=row.locations,
        functions=row.functions,
        activities=row.activities,
        lead_auditor=row.lead_auditor,
        auditors=row.auditors,
        technical_experts=row.technical_experts,
        observers=row.observers,
        status="draft",
        processes=row.processes,
    )
    db.add(duplicate)
    db.commit()
    db.refresh(duplicate)
    return {"id": duplicate.id, "status": duplicate.status}


@simple.post("/v1/audit-planning/{audit_id}/archive")
def archive_audit_planning(audit_id: str, payload: Optional[dict] = None, db: Session = Depends(get_db)):
    row = db.get(AuditProcess, audit_id)
    if not row or row.org_id != get_org(db).id:
        raise HTTPException(404, "Audit plan not found")
    row.status = "archived"
    row.archive_reason = (payload or {}).get("reason") or "Archived"
    db.commit()
    return {"ok": True, "status": row.status}


@simple.get("/v1/audit-processes")
def audit_processes(year: int = 2026, db: Session = Depends(get_db)):
    org = get_org(db)
    rows = db.query(AuditProcess).filter(AuditProcess.org_id == org.id, AuditProcess.year == year).all()
    out = []
    for row in rows:
        cells = db.query(AuditCell).filter(AuditCell.process_id == row.id).all()
        out.append(
            {
                "id": row.id,
                "name": row.name,
                "year": row.year,
                "ncr_count": row.ncr_count,
                "ofi_count": row.ofi_count,
                "score": float(row.score) if row.score is not None else None,
                "cells": {c.month: c.status for c in cells},
            }
        )
    return out


@simple.post("/v1/audit-processes")
def create_audit_process(payload: dict, db: Session = Depends(get_db)):
    org = get_org(db)
    row = AuditProcess(org_id=org.id, year=payload.get("year", 2026), name=payload["name"])
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "name": row.name, "year": row.year, "cells": {}}


@simple.post("/v1/audit-processes/{process_id}/cells")
def set_cell(process_id: str, payload: dict, db: Session = Depends(get_db)):
    org = get_org(db)
    process = db.get(AuditProcess, process_id)
    if not process or process.org_id != org.id:
        raise HTTPException(404, "Audit process not found")
    month = int(payload["month"])
    status = payload.get("status", "planned")
    cell = db.query(AuditCell).filter(AuditCell.process_id == process_id, AuditCell.month == month).first()
    if not cell:
        cell = AuditCell(process_id=process_id, month=month, status=status)
        db.add(cell)
    else:
        cell.status = status
    db.commit()
    return {"ok": True, "month": month, "status": status}


@simple.post("/v1/policies/auto-generate", response_model=list[PolicyOut])
def auto_generate_policies(payload: Optional[dict] = None, db: Session = Depends(get_db)):
    org = get_org(db)
    standard = (payload or {}).get("standard") or "ISO 37001:2025"
    if standard.startswith("ISO 9001"):
        templates = [
            (
                "Quality Policy",
                "5.2",
                f"{org.name} is committed to meeting customer and applicable statutory and regulatory requirements, "
                "continually improving the effectiveness of its quality management system, and preventing nonconformity "
                "of products and services.",
            ),
            (
                "Product & Service Conformity Policy",
                "8.6",
                "Products and services shall only be released after verification that acceptance criteria have been met. "
                "Nonconforming outputs shall be identified, segregated and dispositioned per the nonconforming output procedure.",
            ),
            (
                "Customer Requirements Management Policy",
                "8.2",
                "Customer requirements shall be determined, reviewed and confirmed before commitment, and changes to "
                "requirements shall be communicated to relevant functions and controlled documented information.",
            ),
        ]
    else:
        templates = [
            (
                "Anti-Bribery Policy",
                "5.2",
                "Uno Corp prohibits bribery in any form, requires compliance with applicable anti-bribery laws, "
                "and encourages raising concerns in good faith without fear of reprisal.",
            ),
            (
                "Gifts and Hospitality Policy",
                "8.7",
                "Gifts, hospitality, donations and similar benefits shall be recorded, reviewed against defined limits, "
                "and declined where they could reasonably be perceived as a bribe.",
            ),
            (
                "Speak-Up / Raising Concerns Policy",
                "8.9",
                "Personnel and business associates may report suspected bribery confidentially. "
                "Retaliation against good-faith reports is prohibited.",
            ),
        ]
    created = []
    for title, clause, body in templates:
        exists = db.query(Policy).filter(Policy.org_id == org.id, Policy.title == title).first()
        if exists:
            created.append(exists)
            continue
        row = Policy(org_id=org.id, title=title, body=body, clause_code=clause, status="draft")
        db.add(row)
        created.append(row)
    db.commit()
    for row in created:
        db.refresh(row)
    return created
