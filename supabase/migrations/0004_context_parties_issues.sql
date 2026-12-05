alter table public.interested_parties
  add column if not exists category text,
  add column if not exists internal_external text,
  add column if not exists expectations text,
  add column if not exists applicable_requirements text,
  add column if not exists abms_relevance text,
  add column if not exists influence text,
  add column if not exists risk_relevance text,
  add column if not exists monitoring_method text,
  add column if not exists review_frequency text,
  add column if not exists owner text,
  add column if not exists evidence text,
  add column if not exists last_review date,
  add column if not exists next_review date,
  add column if not exists related_issue_ids jsonb not null default '[]'::jsonb;

update public.interested_parties
set related_issue_ids = coalesce(related_issue_ids, '[]'::jsonb);

create table if not exists public.organizational_issues (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  issue_code text,
  issue_type text not null default 'internal',
  title text not null,
  description text,
  relevant_function text,
  impact text,
  abms_relevance text,
  source text,
  review_date date,
  owner text,
  related_party_ids jsonb not null default '[]'::jsonb,
  related_risk_ids jsonb not null default '[]'::jsonb,
  related_opportunity_ids jsonb not null default '[]'::jsonb,
  related_control_ids jsonb not null default '[]'::jsonb,
  related_objective_ids jsonb not null default '[]'::jsonb,
  evidence text,
  created_at timestamptz not null default now()
);
