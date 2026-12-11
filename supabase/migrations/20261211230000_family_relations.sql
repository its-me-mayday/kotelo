create type public.relation_kind as enum ('parent', 'partner');

create table public.family_relations (
  family_id uuid not null references public.families (id) on delete cascade,
  from_id uuid not null,
  to_id uuid not null,
  kind public.relation_kind not null,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id, kind),
  constraint family_relations_distinct check (from_id <> to_id),
  constraint family_relations_partner_order check (kind <> 'partner' or from_id < to_id),
  constraint family_relations_from_fkey foreign key (from_id, family_id)
    references public.family_members (id, family_id) on delete cascade,
  constraint family_relations_to_fkey foreign key (to_id, family_id)
    references public.family_members (id, family_id) on delete cascade
);

create index family_relations_to_idx on public.family_relations (to_id);
create index family_relations_family_idx on public.family_relations (family_id);

create function private.guard_relation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  older date;
  younger date;
begin
  if new.kind = 'parent' then
    select birth_date into older from public.family_members where id = new.from_id;
    select birth_date into younger from public.family_members where id = new.to_id;
    if older is not null and younger is not null and older >= younger then
      raise exception 'a parent must be older than the child' using errcode = '23514';
    end if;
    if exists (
      select 1 from public.family_relations r
      where r.kind = 'parent' and r.from_id = new.to_id and r.to_id = new.from_id
    ) then
      raise exception 'two people cannot be each other''s parent' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger family_relations_guard
before insert on public.family_relations
for each row execute function private.guard_relation();

create function private.audit_relation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.audit(new.family_id, 'relation.added', new.to_id,
      jsonb_build_object('from', new.from_id, 'kind', new.kind));
    return new;
  end if;
  perform private.audit(old.family_id, 'relation.removed', old.to_id,
    jsonb_build_object('from', old.from_id, 'kind', old.kind));
  return old;
end;
$$;

create trigger family_relations_audit
after insert or delete on public.family_relations
for each row execute function private.audit_relation();

alter table public.family_relations enable row level security;

revoke all on public.family_relations from anon, authenticated;
grant select, delete on public.family_relations to authenticated;
grant insert (family_id, from_id, to_id, kind) on public.family_relations to authenticated;

create policy "members read relations"
on public.family_relations for select to authenticated
using (private.is_member(family_id));

create policy "owners and admins add relations"
on public.family_relations for insert to authenticated
with check (private.has_role(family_id, '{owner,admin}'));

create policy "owners and admins remove relations"
on public.family_relations for delete to authenticated
using (private.has_role(family_id, '{owner,admin}'));

revoke all on function private.guard_relation() from public, anon;
revoke all on function private.audit_relation() from public, anon;
