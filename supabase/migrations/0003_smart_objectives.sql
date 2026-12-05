alter table public.objectives
  add column if not exists objective_code text,
  add column if not exists baseline numeric,
  add column if not exists target_value numeric,
  add column if not exists unit text,
  add column if not exists measurement_method text,
  add column if not exists start_date date,
  add column if not exists review_frequency text,
  add column if not exists current_value numeric,
  add column if not exists comments text,
  add column if not exists evidence text,
  add column if not exists related_risks jsonb not null default '[]'::jsonb,
  add column if not exists related_opportunities jsonb not null default '[]'::jsonb,
  add column if not exists related_controls jsonb not null default '[]'::jsonb;

update public.objectives
set related_risks = coalesce(related_risks, '[]'::jsonb),
    related_opportunities = coalesce(related_opportunities, '[]'::jsonb),
    related_controls = coalesce(related_controls, '[]'::jsonb);

create table if not exists public.objective_results (
  id uuid primary key default gen_random_uuid(),
  objective_id uuid not null references public.objectives(id) on delete cascade,
  period text not null,
  actual_value numeric not null,
  status text not null default 'on_track',
  comments text,
  evidence text,
  created_at timestamptz not null default now()
);
