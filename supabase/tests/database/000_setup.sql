create extension if not exists pgtap with schema extensions;

create schema if not exists tests;

create or replace function tests.create_user(identifier text, confirmed boolean default true)
returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into auth.users (
    id, instance_id, aud, role, email, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  values (
    gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    identifier || '@test.kotelo', case when confirmed then now() end,
    '{}', '{}', now(), now()
  )
  returning id;
$$;

create or replace function tests.user_id(identifier text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users where email = identifier || '@test.kotelo';
$$;

create or replace function tests.authenticate_as(identifier text)
returns void
language plpgsql
as $$
begin
  perform set_config(
    'request.jwt.claims',
    json_build_object(
      'sub', tests.user_id(identifier),
      'role', 'authenticated',
      'email', identifier || '@test.kotelo'
    )::text,
    true
  );
  perform set_config('role', 'authenticated', true);
end;
$$;

create or replace function tests.authenticate_as_anon()
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end;
$$;

create or replace function tests.member_id(target_family uuid, identifier text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.family_members
  where family_id = target_family and user_id = tests.user_id(identifier);
$$;

create or replace function tests.add_member(
  target_family uuid,
  identifier text,
  member_role public.member_role
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into public.family_members (family_id, user_id, display_name, role)
  values (target_family, tests.user_id(identifier), identifier, member_role)
  returning id;
$$;

grant usage on schema tests to anon, authenticated;
grant execute on all functions in schema tests to anon, authenticated;

begin;
select plan(1);
select has_schema('tests');
select * from finish();
commit;
