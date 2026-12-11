create type public.fact_status as enum ('documented', 'declared', 'inferred', 'unverified');

create table public.facts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  subject_id uuid,
  document_id uuid,
  module text not null,
  kind text not null,
  value_text text,
  value_number numeric,
  unit text,
  valid_from date,
  valid_to date,
  status public.fact_status not null,
  version integer not null default 1,
  supersedes uuid,
  extracted_at timestamptz not null default now(),
  created_by uuid not null,
  constraint facts_id_family_key unique (id, family_id),
  constraint facts_module_check check (module ~ '^[a-z][a-z0-9_]{0,39}$'),
  constraint facts_kind_check check (kind ~ '^[a-z][a-z0-9_.]{0,79}$'),
  constraint facts_value_check check (value_text is not null or value_number is not null),
  constraint facts_unit_check check (unit is null or length(unit) <= 20),
  constraint facts_valid_range check (valid_to is null or valid_from is null or valid_to >= valid_from),
  constraint facts_version_check check (version >= 1),
  constraint facts_documented_check check (status <> 'documented' or document_id is not null),
  constraint facts_supersedes_check check ((version = 1) = (supersedes is null)),
  constraint facts_subject_fkey foreign key (subject_id, family_id)
    references public.family_members (id, family_id) on delete cascade,
  constraint facts_document_fkey foreign key (document_id, family_id)
    references public.documents (id, family_id) on delete cascade,
  constraint facts_supersedes_fkey foreign key (supersedes, family_id)
    references public.facts (id, family_id) on delete restrict,
  constraint facts_creator_fkey foreign key (created_by, family_id)
    references public.family_members (id, family_id)
);

create unique index facts_successor_key on public.facts (supersedes) where supersedes is not null;
create index facts_family_kind_idx on public.facts (family_id, kind);
create index facts_subject_idx on public.facts (subject_id) where subject_id is not null;
create index facts_document_idx on public.facts (document_id) where document_id is not null;

create function private.can_view_fact(
  target_family uuid,
  doc uuid,
  fact_subject uuid,
  fact_creator uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when doc is not null then private.can_view_document_id(doc)
    else coalesce(
      (select fact_creator = me.id
         or fact_subject = me.id
         or (fact_subject is not null and private.guards(me.id, fact_subject))
       from (select private.member_id(target_family) as id) me
       where me.id is not null),
      false
    )
  end;
$$;

create function private.check_fact_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous public.facts;
begin
  if new.supersedes is null then
    return new;
  end if;
  select * into previous from public.facts f where f.id = new.supersedes;
  if previous.module <> new.module
    or previous.kind <> new.kind
    or previous.subject_id is distinct from new.subject_id
    or new.version <> previous.version + 1 then
    raise exception 'a fact version continues the same fact' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger facts_check_version
before insert on public.facts
for each row execute function private.check_fact_version();

create function private.audit_fact()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.audit(new.family_id, 'fact.recorded', new.id,
      jsonb_build_object('module', new.module, 'kind', new.kind, 'status', new.status));
    return new;
  end if;
  perform private.audit(old.family_id, 'fact.removed', old.id,
    jsonb_build_object('module', old.module, 'kind', old.kind));
  return old;
end;
$$;

create trigger facts_audit
after insert or delete on public.facts
for each row execute function private.audit_fact();

alter table public.facts enable row level security;

revoke all on public.facts from anon, authenticated;
grant select, delete on public.facts to authenticated;
grant insert (
  id, family_id, subject_id, document_id, module, kind, value_text, value_number, unit,
  valid_from, valid_to, status, version, supersedes, created_by
) on public.facts to authenticated;

create policy "members see facts they may see"
on public.facts for select to authenticated
using (private.can_view_fact(family_id, document_id, subject_id, created_by));

create policy "contributors record facts"
on public.facts for insert to authenticated
with check (
  private.has_role(family_id, '{owner,admin,member}')
  and created_by = private.member_id(family_id)
  and private.can_view_fact(family_id, document_id, subject_id, created_by)
);

create policy "authors and owners remove facts"
on public.facts for delete to authenticated
using (
  private.has_role(family_id, '{owner,admin}')
  or created_by = private.member_id(family_id)
);

revoke all on function private.can_view_fact(uuid, uuid, uuid, uuid) from public, anon;
grant execute on function private.can_view_fact(uuid, uuid, uuid, uuid) to authenticated;
