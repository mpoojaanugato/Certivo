do $$
declare
  table_name text;
  column_name text;
begin
  foreach table_name in array array['policies', 'objectives', 'interested_parties', 'organizational_issues', 'risks', 'opportunities'] loop
    foreach column_name in array array['audit_requirement_ids', 'evidence_ids', 'finding_ids', 'document_ids'] loop
      execute format('alter table public.%I add column if not exists %I jsonb not null default ''[]''::jsonb', table_name, column_name);
      execute format('update public.%I set %I = coalesce(%I, ''[]''::jsonb)', table_name, column_name, column_name);
    end loop;
  end loop;
end $$;
