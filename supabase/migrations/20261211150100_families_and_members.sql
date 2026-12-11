create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create type public.member_role as enum ('owner', 'admin', 'member', 'viewer');
create type public.member_status as enum ('pending', 'active');

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid references auth.users (id) on delete restrict,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  birth_date date,
  role public.member_role,
  status public.member_status not null default 'active',
  created_at timestamptz not null default now(),
  constraint family_members_id_family_key unique (id, family_id),
  constraint family_members_family_user_key unique (family_id, user_id),
  constraint family_members_account_has_role check ((user_id is null) = (role is null)),
  constraint family_members_profile_is_active check (user_id is not null or status = 'active')
);

create index family_members_user_idx on public.family_members (user_id);

create table public.audit_events (
  id bigint generated always as identity primary key,
  family_id uuid not null references public.families (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  target_id uuid,
  details jsonb not null default '{}' check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

create index audit_events_family_idx on public.audit_events (family_id, created_at desc);

create function private.has_role(target_family uuid, roles public.member_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.family_members m
    where m.family_id = target_family
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and m.role = any (roles)
  );
$$;

create function private.is_member(target_family uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(target_family, '{owner,admin,member,viewer}');
$$;

create function private.member_id(target_family uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id
  from public.family_members m
  where m.family_id = target_family
    and m.user_id = (select auth.uid())
    and m.status = 'active';
$$;

create function private.audit(target_family uuid, event text, target uuid, event_details jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_events (family_id, actor_id, action, target_id, details)
  values (target_family, (select auth.uid()), event, target, event_details);
$$;

create function private.guard_member_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_is_owner boolean;
  removes_owner boolean;
begin
  if (select auth.uid()) is null then
    return coalesce(new, old);
  end if;

  actor_is_owner := private.has_role(old.family_id, '{owner}');
  removes_owner := old.role = 'owner'
    and (tg_op = 'DELETE' or new.role is distinct from 'owner');

  if tg_op = 'UPDATE' and new.role is distinct from old.role
    and 'owner' = any (array[old.role, new.role]) and not actor_is_owner then
    raise exception 'only owners can grant or revoke the owner role' using errcode = '42501';
  end if;

  if tg_op = 'DELETE' and old.role = 'owner' and not actor_is_owner then
    raise exception 'only owners can remove an owner' using errcode = '42501';
  end if;

  if removes_owner and not exists (
    select 1
    from public.family_members m
    where m.family_id = old.family_id
      and m.id <> old.id
      and m.role = 'owner'
      and m.status = 'active'
  ) then
    raise exception 'a family needs at least one owner' using errcode = '23514';
  end if;

  if tg_op = 'DELETE' then
    perform private.audit(old.family_id, 'member.removed', old.id, '{}');
    return old;
  end if;

  if new.role is distinct from old.role then
    perform private.audit(
      old.family_id,
      'member.role_changed',
      old.id,
      jsonb_build_object('from', old.role, 'to', new.role)
    );
  end if;
  return new;
end;
$$;

create trigger family_members_guard
before update or delete on public.family_members
for each row execute function private.guard_member_change();

create function public.create_family(family_name text, owner_display_name text)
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

  insert into public.family_members (family_id, user_id, display_name, role)
  values (new_family, (select auth.uid()), owner_display_name, 'owner')
  returning id into new_member;

  perform private.audit(new_family, 'family.created', new_member, '{}');
  return new_family;
end;
$$;

alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.audit_events enable row level security;

revoke all on public.families, public.family_members, public.audit_events from anon, authenticated;
grant select on public.families, public.family_members, public.audit_events to authenticated;
grant update (name) on public.families to authenticated;
grant insert (family_id, display_name, birth_date) on public.family_members to authenticated;
grant update (display_name, birth_date, role) on public.family_members to authenticated;
grant delete on public.family_members to authenticated;

create policy "members read their families"
on public.families for select to authenticated
using (private.is_member(id));

create policy "owners and admins rename their families"
on public.families for update to authenticated
using (private.has_role(id, '{owner,admin}'))
with check (private.has_role(id, '{owner,admin}'));

create policy "members read their family members"
on public.family_members for select to authenticated
using (private.is_member(family_id) or user_id = (select auth.uid()));

create policy "owners and admins add managed profiles"
on public.family_members for insert to authenticated
with check (private.has_role(family_id, '{owner,admin}') and user_id is null);

create policy "owners and admins update members"
on public.family_members for update to authenticated
using (private.has_role(family_id, '{owner,admin}'))
with check (private.has_role(family_id, '{owner,admin}'));

create policy "owners and admins remove members"
on public.family_members for delete to authenticated
using (private.has_role(family_id, '{owner,admin}'));

create policy "owners and admins read the audit log"
on public.audit_events for select to authenticated
using (private.has_role(family_id, '{owner,admin}'));

revoke all on all functions in schema private from public, anon;
grant execute on function private.has_role(uuid, public.member_role[]) to authenticated;
grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.member_id(uuid) to authenticated;
revoke execute on function public.create_family(text, text) from public, anon;
grant execute on function public.create_family(text, text) to authenticated;
