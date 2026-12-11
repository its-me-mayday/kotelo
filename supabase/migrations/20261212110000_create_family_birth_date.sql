drop function public.create_family(text, text);

create function public.create_family(
  family_name text,
  owner_display_name text,
  owner_birth_date date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_family uuid;
  new_member uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  insert into public.families (name, created_by)
  values (family_name, (select auth.uid()))
  returning id into new_family;

  insert into public.family_members (family_id, user_id, display_name, birth_date, role)
  values (new_family, (select auth.uid()), owner_display_name, owner_birth_date, 'owner')
  returning id into new_member;

  perform private.audit(new_family, 'family.created', new_member, '{}');
  return new_family;
end;
$$;

revoke all on function public.create_family(text, text, date) from public, anon;
grant execute on function public.create_family(text, text, date) to authenticated;
