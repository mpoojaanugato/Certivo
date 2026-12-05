alter table audit_processes add column if not exists audit_number text;
alter table audit_processes add column if not exists organization text;
alter table audit_processes add column if not exists standard text;
alter table audit_processes add column if not exists audit_type text;
alter table audit_processes add column if not exists objective text;
alter table audit_processes add column if not exists criteria text;
alter table audit_processes add column if not exists start_date date;
alter table audit_processes add column if not exists end_date date;
alter table audit_processes add column if not exists opening_meeting timestamptz;
alter table audit_processes add column if not exists closing_meeting timestamptz;
alter table audit_processes add column if not exists report_due_date date;
alter table audit_processes add column if not exists scope text;
alter table audit_processes add column if not exists scope_statement text;
alter table audit_processes add column if not exists locations jsonb default '[]'::jsonb;
alter table audit_processes add column if not exists functions jsonb default '[]'::jsonb;
alter table audit_processes add column if not exists activities jsonb default '[]'::jsonb;
alter table audit_processes add column if not exists lead_auditor text;
alter table audit_processes add column if not exists auditors jsonb default '[]'::jsonb;
alter table audit_processes add column if not exists technical_experts jsonb default '[]'::jsonb;
alter table audit_processes add column if not exists observers jsonb default '[]'::jsonb;
alter table audit_processes add column if not exists status text not null default 'draft';
alter table audit_processes add column if not exists archive_reason text;
alter table audit_processes add column if not exists processes jsonb default '[]'::jsonb;

create table if not exists audit_team (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  role text,
  department text,
  email text,
  is_lead boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists audit_requirements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  process_id uuid not null references audit_processes(id) on delete cascade,
  code text not null,
  title text not null,
  clause_code text,
  description text,
  owner text,
  status text not null default 'planned',
  created_at timestamptz not null default now()
);

create table if not exists audit_assessments (
  id uuid primary key default gen_random_uuid(),
  requirement_id uuid not null references audit_requirements(id) on delete cascade,
  assessor text,
  assessed_on date,
  result text not null default 'not_started',
  score int,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists audit_evidence (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references audit_assessments(id) on delete cascade,
  title text not null,
  evidence_type text,
  document_ref text,
  summary text,
  uploaded_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists audit_findings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  requirement_id uuid references audit_requirements(id) on delete set null,
  title text not null,
  description text,
  severity text not null default 'medium',
  status text not null default 'open',
  reported_by text,
  reported_at date,
  created_at timestamptz not null default now()
);

create table if not exists corrective_actions (
  id uuid primary key default gen_random_uuid(),
  finding_id uuid not null references audit_findings(id) on delete cascade,
  title text not null,
  description text,
  owner text,
  due_date date,
  priority text not null default 'medium',
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists action_evidence (
  id uuid primary key default gen_random_uuid(),
  corrective_action_id uuid not null references corrective_actions(id) on delete cascade,
  title text not null,
  document_ref text,
  summary text,
  uploaded_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists verification (
  id uuid primary key default gen_random_uuid(),
  corrective_action_id uuid not null references corrective_actions(id) on delete cascade,
  verifier text,
  verified_on date,
  result text not null default 'pending',
  comments text,
  created_at timestamptz not null default now()
);

create table if not exists audit_reports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  process_id uuid references audit_processes(id) on delete set null,
  report_no text not null,
  title text not null,
  report_date date,
  summary text,
  status text not null default 'draft',
  created_at timestamptz not null default now()
);
