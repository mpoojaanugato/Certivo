alter table public.policies
  add column if not exists policy_number text,
  add column if not exists version text,
  add column if not exists effective_date date,
  add column if not exists review_date date,
  add column if not exists owner text,
  add column if not exists approver text,
  add column if not exists approval_date date,
  add column if not exists attached_document text,
  add column if not exists related_objectives jsonb not null default '[]'::jsonb,
  add column if not exists related_risks jsonb not null default '[]'::jsonb,
  add column if not exists related_controls jsonb not null default '[]'::jsonb,
  add column if not exists communicated_to jsonb not null default '[]'::jsonb,
  add column if not exists communication_methods jsonb not null default '[]'::jsonb,
  add column if not exists communicated_date date;

update public.policies
set related_objectives = coalesce(related_objectives, '[]'::jsonb),
    related_risks = coalesce(related_risks, '[]'::jsonb),
    related_controls = coalesce(related_controls, '[]'::jsonb),
    communicated_to = coalesce(communicated_to, '[]'::jsonb),
    communication_methods = coalesce(communication_methods, '[]'::jsonb);
