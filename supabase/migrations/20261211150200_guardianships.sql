create table public.guardianships (
  family_id uuid not null references public.families (id) on delete cascade,
  guardian_id uuid not null,
  ward_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (guardian_id, ward_id),
  constraint guardianships_distinct_members check (guardian_id <> ward_id),
  constraint guardianships_guardian_fkey foreign key (guardian_id, family_id)
    references public.family_members (id, family_id) on delete cascade,
  constraint guardianships_ward_fkey foreign key (ward_id, family_id)
    references public.family_members (id, family_id) on delete cascade
);

create index guardianships_ward_idx on public.guardianships (ward_id);

create function private.is_minor(member uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select m.birth_date > current_date - interval '18 years'
     from public.family_members m
     where m.id = member),
    false
  );
$$;

create function private.guards(guardian uuid, ward uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select guardian is not null
    and ward is not null
    and private.is_minor(ward)
    and exists (
      select 1
      from public.guardianships g
      where g.guardian_id = guardian and g.ward_id = ward
    );
$$;

create function private.audit_guardianship()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.audit(new.family_id, 'guardianship.granted', new.ward_id,
      jsonb_build_object('guardian', new.guardian_id));
    return new;
  end if;
  perform private.audit(old.family_id, 'guardianship.revoked', old.ward_id,
    jsonb_build_object('guardian', old.guardian_id));
  return old;
end;
$$;

create trigger guardianships_audit
after insert or delete on public.guardianships
for each row execute function private.audit_guardianship();

alter table public.guardianships enable row level security;

revoke all on public.guardianships from anon, authenticated;
grant select, delete on public.guardianships to authenticated;
grant insert (family_id, guardian_id, ward_id) on public.guardianships to authenticated;

create policy "members read guardianships"
on public.guardianships for select to authenticated
using (private.is_member(family_id));

create policy "owners and admins grant guardianships"
on public.guardianships for insert to authenticated
with check (private.has_role(family_id, '{owner,admin}'));

create policy "owners and admins revoke guardianships"
on public.guardianships for delete to authenticated
using (private.has_role(family_id, '{owner,admin}'));

revoke all on function private.is_minor(uuid) from public, anon;
revoke all on function private.guards(uuid, uuid) from public, anon;
revoke all on function private.audit_guardianship() from public, anon;
grant execute on function private.is_minor(uuid) to authenticated;
grant execute on function private.guards(uuid, uuid) to authenticated;
