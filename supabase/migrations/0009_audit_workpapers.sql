alter table audit_evidence add column if not exists assessment_id uuid references audit_assessments(id) on delete set null;
alter table audit_evidence alter column assessment_id drop not null;
alter table audit_evidence add column if not exists audit_id uuid references audit_processes(id) on delete cascade;
alter table audit_evidence add column if not exists description text;
alter table audit_evidence add column if not exists evidence_date date;
alter table audit_evidence add column if not exists source text;
alter table audit_evidence add column if not exists process text;
alter table audit_evidence add column if not exists clause_code text;
alter table audit_evidence add column if not exists collected_by text;
alter table audit_evidence add column if not exists attachment text;
alter table audit_evidence add column if not exists linked_requirement_ids jsonb default '[]'::jsonb;
alter table audit_evidence add column if not exists linked_finding_ids jsonb default '[]'::jsonb;
alter table audit_evidence add column if not exists interview_data jsonb default '{}'::jsonb;
alter table audit_evidence add column if not exists sample_data jsonb default '{}'::jsonb;

alter table audit_findings add column if not exists audit_id uuid references audit_processes(id) on delete cascade;
alter table audit_findings add column if not exists finding_type text not null default 'observation';
alter table audit_findings add column if not exists clause_code text;
alter table audit_findings add column if not exists process text;
alter table audit_findings add column if not exists criterion text;
alter table audit_findings add column if not exists objective_evidence text;
alter table audit_findings add column if not exists statement_of_nonconformity text;
alter table audit_findings add column if not exists linked_evidence_ids jsonb default '[]'::jsonb;
alter table audit_findings add column if not exists auditor text;

alter table audit_reports add column if not exists template text not null default 'ISO 37001 Internal Audit';
alter table audit_reports add column if not exists included_sections jsonb default '[]'::jsonb;
alter table audit_reports add column if not exists conclusion text;
alter table audit_reports add column if not exists configuration jsonb default '{}'::jsonb;
