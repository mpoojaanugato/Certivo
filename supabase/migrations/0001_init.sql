-- ISO 37001:2025 ABMS — initial schema for Supabase / Postgres
-- Apply in the SQL editor, then point FastAPI DATABASE_URL at the pooler/db URL.

create extension if not exists "pgcrypto";

create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  doc_prefix text not null default 'UC-DC',
  created_at timestamptz not null default now()
);

create table if not exists iso_clauses (
  code text primary key,
  title text not null,
  parent_code text references iso_clauses(code)
);

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  doc_no text not null,
  title text not null,
  category text not null default 'controlled',
  status text not null default 'active',
  revision int not null default 1,
  clause_code text references iso_clauses(code),
  effective_date date,
  created_at timestamptz not null default now(),
  unique (org_id, doc_no)
);

create table if not exists document_revisions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents(id) on delete cascade,
  revision int not null,
  change_summary text,
  created_at timestamptz not null default now()
);

create table if not exists procedures (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  proc_no text not null,
  title text not null,
  clause_code text references iso_clauses(code),
  owner text,
  status text not null default 'draft',
  revision int not null default 0,
  created_at timestamptz not null default now(),
  unique (org_id, proc_no)
);

create table if not exists ncrs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  ncr_no text not null,
  ncr_type text not null default 'internal',
  issued_to text,
  date_issued date,
  days_to_close int default 14,
  due_date date,
  raised_by text,
  summary text,
  description text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  unique (org_id, ncr_no)
);

create table if not exists policies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  title text not null,
  body text,
  clause_code text references iso_clauses(code),
  status text not null default 'draft',
  created_at timestamptz not null default now()
);

create table if not exists objectives (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  title text not null,
  metric text,
  target text,
  owner text,
  due_date date,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists interested_parties (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  party_type text,
  needs text,
  created_at timestamptz not null default now()
);

create table if not exists risks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  title text not null,
  likelihood text,
  impact text,
  treatment text,
  clause_code text references iso_clauses(code),
  created_at timestamptz not null default now()
);

create table if not exists opportunities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  title text not null,
  action text,
  owner text,
  created_at timestamptz not null default now()
);

create table if not exists instruments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  instrument_id text not null,
  description text,
  serial_no text,
  location text,
  last_cal date,
  interval_months int,
  next_due date,
  status text not null default 'in_tolerance',
  responsible text,
  created_at timestamptz not null default now()
);

create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  category text,
  risk_level text,
  due_diligence_status text default 'pending',
  commitment_status text default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists personnel (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  full_name text not null,
  role text,
  department text,
  competence_status text default 'pending',
  last_training date,
  created_at timestamptz not null default now()
);

create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  source text,
  summary text,
  score int,
  created_at timestamptz not null default now()
);

create table if not exists audit_processes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  year int not null,
  name text not null,
  ncr_count int default 0,
  ofi_count int default 0,
  score numeric,
  created_at timestamptz not null default now()
);

create table if not exists audit_cells (
  id uuid primary key default gen_random_uuid(),
  process_id uuid not null references audit_processes(id) on delete cascade,
  month int not null check (month between 1 and 12),
  status text not null default 'planned'
);

create table if not exists management_reviews (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  year int not null,
  title text not null,
  scheduled_on date,
  status text not null default 'planned',
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists abms_processes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  document_number text,
  iso_clause text,
  owner text,
  prepared_by text,
  core_team text,
  customer text,
  revision int default 0,
  effective_date date,
  revision_date date,
  customer_approval_date date,
  status text not null default 'draft',
  description text,
  created_at timestamptz not null default now()
);

alter table organizations enable row level security;
-- Prototype: policies to be added when auth is wired. Service-role / FastAPI uses the db URL.
