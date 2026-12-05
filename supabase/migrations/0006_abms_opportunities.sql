alter table public.opportunities
  add column if not exists opportunity_code text,
  add column if not exists source text,
  add column if not exists description text,
  add column if not exists expected_benefit text,
  add column if not exists priority text not null default 'medium',
  add column if not exists target_date date,
  add column if not exists status text not null default 'open',
  add column if not exists evidence text;

update public.opportunities
set priority = coalesce(priority, 'medium'),
    status = coalesce(status, 'open');

create table if not exists public.opportunity_actions (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  action text not null,
  responsible_person text,
  due_date date,
  evidence text,
  completion integer not null default 0 check (completion between 0 and 100),
  status text not null default 'open',
  created_at timestamptz not null default now()
);
