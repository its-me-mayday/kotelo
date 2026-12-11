create type public.deadline_recurrence as enum ('none', 'monthly', 'quarterly', 'yearly');

create table public.deadlines (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  document_id uuid,
  created_by uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  due_on date not null,
  recurrence public.deadline_recurrence not null default 'none',
  remind_days smallint[] not null default '{30,7,1}',
  amount_cents bigint check (amount_cents >= 0),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint deadlines_document_fkey foreign key (document_id, family_id)
    references public.documents (id, family_id) on delete cascade,
  constraint deadlines_creator_fkey foreign key (created_by, family_id)
    references public.family_members (id, family_id) on delete restrict,
  constraint deadlines_remind_days_valid check (
    cardinality(remind_days) <= 5 and 0 <= all (remind_days) and 365 >= all (remind_days)
  )
);

create index deadlines_family_due_idx on public.deadlines (family_id, due_on)
where completed_at is null;
create index deadlines_document_idx on public.deadlines (document_id);

create function private.can_view_deadline(target_family uuid, doc uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when doc is null then private.is_member(target_family)
    else private.can_view_document_id(doc)
  end;
$$;

create function private.can_edit_deadline(target_family uuid, doc uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(target_family, '{owner,admin,member}')
    and private.can_view_deadline(target_family, doc);
$$;

create trigger deadlines_touch_updated_at
before update on public.deadlines
for each row execute function private.touch_updated_at();

alter table public.deadlines enable row level security;

revoke all on public.deadlines from anon, authenticated;
grant select, delete on public.deadlines to authenticated;
grant insert (
  id, family_id, document_id, created_by, title, due_on, recurrence, remind_days, amount_cents
) on public.deadlines to authenticated;
grant update (
  title, due_on, recurrence, remind_days, amount_cents, completed_at
) on public.deadlines to authenticated;

create policy "members read deadlines they may see"
on public.deadlines for select to authenticated
using (private.can_view_deadline(family_id, document_id));

create policy "contributors add deadlines"
on public.deadlines for insert to authenticated
with check (
  private.can_edit_deadline(family_id, document_id)
  and created_by = private.member_id(family_id)
);

create policy "contributors update deadlines"
on public.deadlines for update to authenticated
using (private.can_edit_deadline(family_id, document_id))
with check (private.can_edit_deadline(family_id, document_id));

create policy "contributors delete deadlines"
on public.deadlines for delete to authenticated
using (private.can_edit_deadline(family_id, document_id));

revoke all on function private.can_view_deadline(uuid, uuid) from public, anon;
revoke all on function private.can_edit_deadline(uuid, uuid) from public, anon;
grant execute on function private.can_view_deadline(uuid, uuid) to authenticated;
grant execute on function private.can_edit_deadline(uuid, uuid) to authenticated;
