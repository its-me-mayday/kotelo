create type public.document_visibility as enum ('family', 'personal', 'private', 'shared');

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  owner_id uuid not null,
  subject_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  category text not null check (category ~ '^[a-z][a-z0-9_.-]{0,62}$'),
  module_id text check (module_id ~ '^[a-z][a-z0-9-]{0,62}$'),
  visibility public.document_visibility not null default 'family',
  sensitive boolean not null default false,
  issued_on date,
  expires_on date,
  metadata jsonb not null default '{}' check (jsonb_typeof(metadata) = 'object'),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documents_id_family_key unique (id, family_id),
  constraint documents_owner_fkey foreign key (owner_id, family_id)
    references public.family_members (id, family_id) on delete restrict,
  constraint documents_subject_fkey foreign key (subject_id, family_id)
    references public.family_members (id, family_id) on delete restrict,
  constraint documents_sensitive_not_family check (not (sensitive and visibility = 'family')),
  constraint documents_personal_has_subject check (visibility <> 'personal' or subject_id is not null),
  constraint documents_dates_ordered check (expires_on is null or issued_on is null or expires_on >= issued_on)
);

create index documents_family_idx on public.documents (family_id, created_at desc);
create index documents_subject_idx on public.documents (subject_id);
create index documents_expiry_idx on public.documents (expires_on) where expires_on is not null;

create table public.document_shares (
  document_id uuid not null,
  family_id uuid not null,
  member_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (document_id, member_id),
  constraint document_shares_document_fkey foreign key (document_id, family_id)
    references public.documents (id, family_id) on delete cascade,
  constraint document_shares_member_fkey foreign key (member_id, family_id)
    references public.family_members (id, family_id) on delete cascade
);

create index document_shares_member_idx on public.document_shares (member_id);

create function private.can_view_document(
  target_family uuid,
  doc_visibility public.document_visibility,
  doc_owner uuid,
  doc_subject uuid,
  doc uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select private.member_id(target_family) as id)
  select case
    when me.id is null then false
    when doc_visibility = 'family' then true
    when doc_owner = me.id then true
    when doc_visibility = 'private' then false
    when doc_subject = me.id or private.guards(me.id, doc_subject) then true
    when doc_visibility = 'shared' then exists (
      select 1 from public.document_shares s
      where s.document_id = doc and s.member_id = me.id
    )
    else false
  end
  from me;
$$;

create function private.can_view_document_id(doc uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select private.can_view_document(d.family_id, d.visibility, d.owner_id, d.subject_id, d.id)
     from public.documents d
     where d.id = doc),
    false
  );
$$;

create function private.can_edit_document(
  target_family uuid,
  doc_visibility public.document_visibility,
  doc_owner uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (doc_owner = private.member_id(target_family)
      and private.has_role(target_family, '{owner,admin,member}'))
    or (doc_visibility = 'family' and private.has_role(target_family, '{owner,admin}'));
$$;

create function private.can_edit_document_id(doc uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select private.can_edit_document(d.family_id, d.visibility, d.owner_id)
     from public.documents d
     where d.id = doc),
    false
  );
$$;

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger documents_touch_updated_at
before update on public.documents
for each row execute function private.touch_updated_at();

create function private.audit_document_visibility()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.audit(new.family_id, 'document.visibility_changed', new.id,
    jsonb_build_object('from', old.visibility, 'to', new.visibility));
  return new;
end;
$$;

create trigger documents_audit_visibility
after update of visibility on public.documents
for each row when (old.visibility is distinct from new.visibility)
execute function private.audit_document_visibility();

alter table public.documents enable row level security;
alter table public.document_shares enable row level security;

revoke all on public.documents, public.document_shares from anon, authenticated;
grant select, delete on public.documents, public.document_shares to authenticated;
grant insert (
  id, family_id, owner_id, subject_id, title, category, module_id, visibility,
  sensitive, issued_on, expires_on, metadata
) on public.documents to authenticated;
grant update (
  subject_id, title, category, visibility, sensitive, issued_on, expires_on, metadata, archived_at
) on public.documents to authenticated;
grant insert (document_id, family_id, member_id) on public.document_shares to authenticated;

create policy "members read the documents they may see"
on public.documents for select to authenticated
using (private.can_view_document(family_id, visibility, owner_id, subject_id, id));

create policy "contributors add their own documents"
on public.documents for insert to authenticated
with check (
  private.has_role(family_id, '{owner,admin,member}')
  and owner_id = private.member_id(family_id)
);

create policy "editors update documents"
on public.documents for update to authenticated
using (private.can_edit_document(family_id, visibility, owner_id))
with check (private.can_edit_document(family_id, visibility, owner_id));

create policy "editors delete documents"
on public.documents for delete to authenticated
using (private.can_edit_document(family_id, visibility, owner_id));

create policy "readers see shares of visible documents"
on public.document_shares for select to authenticated
using (private.can_view_document_id(document_id));

create policy "editors share documents"
on public.document_shares for insert to authenticated
with check (private.can_edit_document_id(document_id));

create policy "editors unshare documents"
on public.document_shares for delete to authenticated
using (private.can_edit_document_id(document_id));

revoke all on function private.can_view_document(uuid, public.document_visibility, uuid, uuid, uuid) from public, anon;
revoke all on function private.can_view_document_id(uuid) from public, anon;
revoke all on function private.can_edit_document(uuid, public.document_visibility, uuid) from public, anon;
revoke all on function private.can_edit_document_id(uuid) from public, anon;
revoke all on function private.touch_updated_at() from public, anon;
revoke all on function private.audit_document_visibility() from public, anon;
grant execute on function private.can_view_document(uuid, public.document_visibility, uuid, uuid, uuid) to authenticated;
grant execute on function private.can_view_document_id(uuid) to authenticated;
grant execute on function private.can_edit_document(uuid, public.document_visibility, uuid) to authenticated;
grant execute on function private.can_edit_document_id(uuid) to authenticated;
