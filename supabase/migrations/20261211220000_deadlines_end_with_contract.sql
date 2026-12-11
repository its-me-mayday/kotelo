alter table public.deadlines add column repeat_until date;

create function private.end_deadlines_with_contract()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.deadlines
  set repeat_until = new.terminated_on
  where family_id = new.family_id
    and document_id = new.document_id
    and recurrence <> 'none';
  return new;
end;
$$;

create trigger contracts_end_deadlines
after update of terminated_on on public.contracts
for each row
when (new.terminated_on is distinct from old.terminated_on)
execute function private.end_deadlines_with_contract();
