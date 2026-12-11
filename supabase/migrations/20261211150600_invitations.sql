create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  email text not null check (
    email = lower(email)
    and char_length(email) <= 254
    and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'
  ),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  role public.member_role not null check (role <> 'owner'),
  token_hash bytea not null unique,
  invited_by uuid not null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint invitations_inviter_fkey foreign key (invited_by, family_id)
    references public.family_members (id, family_id) on delete cascade,
  constraint invitations_single_outcome check (accepted_at is null or revoked_at is null)
);

create unique index invitations_one_open_per_email
on public.invitations (family_id, email)
where accepted_at is null and revoked_at is null;

create function public.create_invitation(
  target_family uuid,
  invitee_email text,
  invitee_name text,
  invitee_role public.member_role
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(invitee_email));
  token text := encode(extensions.gen_random_bytes(32), 'hex');
  invitation uuid;
begin
  if not private.has_role(target_family, '{owner,admin}') then
    raise exception 'only owners and admins invite members' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.family_members m
    join auth.users u on u.id = m.user_id
    where m.family_id = target_family and lower(u.email) = normalized_email
  ) then
    raise exception 'this person is already a member' using errcode = '23505';
  end if;

  update public.invitations
  set revoked_at = now()
  where family_id = target_family
    and email = normalized_email
    and accepted_at is null
    and revoked_at is null
    and expires_at <= now();

  insert into public.invitations (
    family_id, email, display_name, role, token_hash, invited_by, expires_at
  )
  values (
    target_family,
    normalized_email,
    invitee_name,
    invitee_role,
    extensions.digest(token, 'sha256'),
    private.member_id(target_family),
    now() + interval '72 hours'
  )
  returning id into invitation;

  perform private.audit(target_family, 'invitation.created', invitation,
    jsonb_build_object('email', normalized_email, 'role', invitee_role));
  return token;
end;
$$;

create function public.accept_invitation(token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  invitation public.invitations;
  user_email text;
  new_member uuid;
begin
  select lower(u.email) into user_email
  from auth.users u
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null;

  select * into invitation
  from public.invitations i
  where i.token_hash = extensions.digest(token, 'sha256')
  for update;

  if user_email is null
    or invitation.id is null
    or invitation.accepted_at is not null
    or invitation.revoked_at is not null
    or invitation.expires_at <= now()
    or invitation.email <> user_email then
    raise exception 'invitation is not valid' using errcode = '22023';
  end if;

  insert into public.family_members (family_id, user_id, display_name, role, status)
  values (invitation.family_id, (select auth.uid()), invitation.display_name, invitation.role, 'pending')
  returning id into new_member;

  update public.invitations
  set accepted_at = now(), accepted_by = (select auth.uid())
  where id = invitation.id;

  perform private.audit(invitation.family_id, 'invitation.accepted', invitation.id,
    jsonb_build_object('member', new_member));
  return new_member;
end;
$$;

create function public.approve_member(member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_family uuid;
begin
  select m.family_id into target_family
  from public.family_members m
  where m.id = member and m.status = 'pending';

  if target_family is null or not private.has_role(target_family, '{owner}') then
    raise exception 'only owners approve pending members' using errcode = '42501';
  end if;

  update public.family_members set status = 'active' where id = member;
  perform private.audit(target_family, 'member.approved', member, '{}');
end;
$$;

create function public.revoke_invitation(invitation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_family uuid;
begin
  select i.family_id into target_family
  from public.invitations i
  where i.id = invitation and i.accepted_at is null and i.revoked_at is null;

  if target_family is null or not private.has_role(target_family, '{owner,admin}') then
    raise exception 'only owners and admins revoke open invitations' using errcode = '42501';
  end if;

  update public.invitations set revoked_at = now() where id = invitation;
  perform private.audit(target_family, 'invitation.revoked', invitation, '{}');
end;
$$;

alter table public.invitations enable row level security;

revoke all on public.invitations from anon, authenticated;
grant select (
  id, family_id, email, display_name, role, invited_by, expires_at,
  accepted_at, accepted_by, revoked_at, created_at
) on public.invitations to authenticated;

create policy "owners and admins read invitations"
on public.invitations for select to authenticated
using (private.has_role(family_id, '{owner,admin}'));

revoke all on function public.create_invitation(uuid, text, text, public.member_role) from public, anon;
revoke all on function public.accept_invitation(text) from public, anon;
revoke all on function public.approve_member(uuid) from public, anon;
revoke all on function public.revoke_invitation(uuid) from public, anon;
grant execute on function public.create_invitation(uuid, text, text, public.member_role) to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
grant execute on function public.approve_member(uuid) to authenticated;
grant execute on function public.revoke_invitation(uuid) to authenticated;
