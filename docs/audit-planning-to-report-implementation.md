# Audit Planning to Audit Report

## Implementation Overview

This document describes the implemented audit workpaper workflow for the ISO 37001:2025 ABMS prototype. The workflow covers six connected stages:

1. Audit Planning
2. Audit Checklist
3. Evidence Repository
4. Findings
5. Audit Report
6. Cross-module Traceability

The implementation uses Next.js and React for the web interface, FastAPI for the API, SQLAlchemy for the local SQLite prototype, and Supabase/Postgres migrations for the promoted schema.

## 1. Audit Planning

### Route

`/audit/planning`

### Purpose

Audit Planning creates and manages the audit record before fieldwork begins.

### Implemented capabilities

- Create a new audit plan.
- Capture audit number, organization, standard, audit type, objective, and criteria.
- Set start date, end date, opening meeting, closing meeting, and report due date.
- Capture scope and scope statement.
- Select locations, functions, activities, and processes.
- Assign lead auditor, auditors, technical experts, and observers.
- Track planning status, including draft, planned, ready for audit, in progress, completed, report draft, report issued, closed, and cancelled.
- Duplicate an existing audit plan.
- Archive an audit plan with a reason.
- Navigate directly from an audit plan to its checklist, evidence, findings, and report.

### API and storage

- `GET /v1/audit-planning`
- `POST /v1/audit-planning`
- `POST /v1/audit-planning/{audit_id}/duplicate`
- `POST /v1/audit-planning/{audit_id}/archive`
- Stored in the `audit_processes` table.

## 2. Audit Checklist

### Route

`/audit/checklist/:auditId`

### Purpose

The checklist is the auditor's live workpaper for assessing requirements against the selected audit.

### Implemented capabilities

- Navigate ISO 37001 clause groups 4 through 10.
- Display requirements by clause.
- Show requirement text and audit questions.
- Assess a requirement as conforming, nonconforming, observation, OFI, or N/A.
- Track not assessed requirements.
- Capture auditor notes and assessment summary.
- Display progress percentage and assessment counts.
- Link evidence to an assessment.
- Create a finding from the requirement context.
- Persist assessments and evidence through the API.
- Use fallback sample requirements when no live requirements have been seeded yet.

### API and storage

- `GET /v1/audit-planning/{audit_id}/requirements`
- `POST /v1/audit-planning/{audit_id}/requirements`
- `GET /v1/audit-requirements/{requirement_id}/assessment`
- `POST /v1/audit-requirements/{requirement_id}/assessment`
- `GET /v1/audit-assessments/{assessment_id}/evidence`
- `POST /v1/audit-assessments/{assessment_id}/evidence`
- Stored in `audit_requirements`, `audit_assessments`, and `audit_evidence`.

## 3. Evidence Repository

### Route

`/audit/evidence/:auditId`

### Purpose

Evidence provides a centralized repository for objective audit evidence while preserving links back to requirements, processes, findings, and the audit.

### Dashboard

The page provides:

- Total evidence count.
- Counts by evidence type.
- Search across title, description, source, and process.
- Filters for evidence type, clause, and process.
- Evidence cards showing date, source, collector, clause, process, and traceability.

### Supported evidence types

- Document
- Record
- Interview
- Observation
- Sample
- Photograph
- System Record
- Other

### Add Evidence workflow

The standard form captures:

- Evidence title
- Evidence type
- Description
- Date
- Source
- Process
- Clause
- Collected by
- Attachment reference
- Linked requirement

### Interview workflow

The interview mini-workflow captures:

- Interviewee
- Position
- Department
- Date
- Auditor
- Questions and responses

The completed interview is saved as evidence.

### Sampling workflow

The sampling mini-workflow captures:

- Population
- Sample size
- Sampling method
- Sampled records

The completed sample is saved as evidence and can be included in the report evidence summary.

### Traceability

Each evidence record can contain:

- Audit link
- Assessment link
- Linked requirement IDs
- Linked finding IDs
- Clause
- Process
- Collector

### API and storage

- `GET /v1/audit-evidence/{audit_id}`
- `POST /v1/audit-evidence/{audit_id}`
- Evidence is stored in `audit_evidence`.
- Legacy evidence linked through an assessment is also included in the centralized audit repository.

## 4. Findings

### Route

`/audit/findings/:auditId`

### Purpose

Findings capture professional, defensible audit conclusions without collapsing the reasoning into one description field.

### Dashboard

The page provides counts for:

- Total findings
- Major NC
- Minor NC
- Observation
- OFI

The finding list shows ID, clause, process, type, status, and linked evidence count.

### Create Finding workflow

The finding form captures:

- Finding type: Major NC, Minor NC, Observation, or OFI.
- Audit, clause, process, and auditor.
- Finding title.
- Requirement or criterion.
- Objective evidence.
- Statement of nonconformity.
- Status: Draft or Final.
- Supporting evidence selection.

### Finding quality check

Before saving, the page checks that:

- Clause is identified.
- Requirement or criterion is identified.
- Objective evidence is provided.
- At least one evidence record is linked.
- Process is identified.
- Finding classification is selected.

The finding is marked READY only when all required checks pass.

### API and storage

- `GET /v1/audit-findings/{audit_id}`
- `POST /v1/audit-findings/{audit_id}`
- `GET /v1/audit-findings`
- `POST /v1/audit-findings`
- Stored in `audit_findings`.

## 5. Audit Report

### Route

`/audit/report/:auditId`

### Purpose

The report turns captured planning, checklist, evidence, and finding data into a structured audit report without requiring the auditor to retype the workpaper results.

### Report readiness

The readiness view checks:

- Audit information
- Audit scope
- Audit team
- Processes
- Checklist completion
- Evidence availability
- Finding completion

It calculates an overall completion percentage and displays unresolved readiness items.

### Report configuration

The auditor can select:

- ISO 37001 Internal Audit
- ISO 37001 Gap Assessment
- ISO 37001 Supplier Audit
- Custom Template

The auditor can include or exclude:

- Executive Summary
- Audit Scope
- Audit Team
- Audit Methodology
- Audit Results
- Findings
- Evidence Summary
- Conclusion
- Appendix

### Report preview

The preview automatically displays:

- Organization
- Standard
- Audit number
- Audit dates
- Lead auditor
- Scope
- Processes
- Assessment statistics
- Editable conclusion

Calculated results include:

- Requirements assessed
- Conforming
- Nonconforming
- Observations
- OFI
- N/A
- Evidence count
- Finding count

### Auditor control

The report includes a system-drafted conclusion, but the conclusion remains editable. The auditor must review and approve the final wording before issuing the report.

### Export actions

- Browser print / PDF preview.
- Word-compatible document download.
- Report configuration persistence.

### API and storage

- `GET /v1/audit-report/{audit_id}`
- `POST /v1/audit-report/{audit_id}`
- Stored in `audit_reports`.

## 6. Cross-module Traceability

The implemented workflow is connected as follows:

```text
Audit Planning
    AUD-001
        |
        v
Audit Checklist
    Clause 8.2
    Assessment: Nonconforming
        |
        v
Evidence Repository
    EV-0024
    Supplier ABC due diligence record
        |
        v
Finding
    F-003
    Minor NC
    Requirement: 8.2
    Evidence: EV-0024
        |
        v
Audit Report
    Finding and objective evidence inserted into report results
```

### Traceability guarantees

- Evidence can be associated with an audit directly.
- Evidence can remain associated through its checklist assessment.
- Findings can reference the audit and requirement.
- Findings can reference supporting evidence IDs.
- Reports calculate results from assessment, evidence, and finding records.
- Audit Planning provides navigation into every downstream workpaper stage.

## Current Prototype Limitations

The workflow is implemented end to end, but these areas remain prototype-level:

- Attachment fields currently store a filename or reference; binary upload storage is not yet implemented.
- PDF output currently uses browser print/preview rather than a server-side PDF generation service.
- Word export is a Word-compatible HTML document rather than a fully formatted DOCX package.
- Requirements need to be seeded or created through the API for a fully populated live checklist.
- Corrective actions, action evidence, verification, client delivery, email, and report revisions are prepared for a later phase.

## Validation Completed

- Frontend TypeScript compilation passes with `npx tsc --noEmit`.
- Backend Python modules compile successfully.
- FastAPI starts successfully.
- Evidence, findings, and report routes are registered.
- Audit evidence schema migration supports standalone evidence records.
- Audit evidence, findings, and report pages return HTTP 200 from the running Next.js server.
