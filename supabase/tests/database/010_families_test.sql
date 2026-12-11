begin;
select plan(18);

select tests.create_user('alice');
select tests.create_user('bob');
select tests.create_user('carol');
select tests.create_user('dave');

select tests.authenticate_as('alice');
select lives_ok(
  $$ select public.create_family('Rossi', 'Alice') $$,
  'an authenticated user creates a family'
);

reset role;
create temporary table ctx as
select id as family_id from public.families where name = 'Rossi';
grant select on ctx to authenticated, anon;
select tests.add_member((select family_id from ctx), 'bob', 'admin');
select tests.add_member((select family_id from ctx), 'carol', 'member');

select is(
  (select role from public.family_members where user_id = tests.user_id('alice') and family_id = (select family_id from ctx)),
  'owner'::public.member_role,
  'the creator becomes the owner'
);

select is(
  (select count(*)::int from public.audit_events where action = 'family.created' and family_id = (select family_id from ctx)),
  1,
  'family creation is audited'
);

select tests.authenticate_as('alice');
select results_eq(
  $$ select name from public.families $$,
  $$ values ('Rossi') $$,
  'a member reads the family'
);

select tests.authenticate_as('dave');
select is_empty($$ select * from public.families $$, 'an outsider sees no family');
select is_empty($$ select * from public.family_members $$, 'an outsider sees no member');

select tests.authenticate_as_anon();
select throws_ok(
  $$ select * from public.families $$,
  '42501',
  null,
  'anonymous users have no access to families'
);

select tests.authenticate_as('carol');
update public.families set name = 'Hacked' where id = (select family_id from ctx);
reset role;
select is(
  (select name from public.families where id = (select family_id from ctx)),
  'Rossi',
  'a plain member cannot rename the family'
);

select tests.authenticate_as('bob');
update public.families set name = 'Rossi Bianchi' where id = (select family_id from ctx);
reset role;
select is(
  (select name from public.families where id = (select family_id from ctx)),
  'Rossi Bianchi',
  'an admin renames the family'
);

select tests.authenticate_as('carol');
select throws_ok(
  $$ insert into public.family_members (family_id, display_name)
     values ((select family_id from ctx), 'Leo') $$,
  '42501',
  null,
  'a plain member cannot add profiles'
);

select tests.authenticate_as('bob');
select lives_ok(
  $$ insert into public.family_members (family_id, display_name, birth_date)
     values ((select family_id from ctx), 'Leo', current_date - interval '8 years') $$,
  'an admin adds a managed profile'
);

select throws_ok(
  $$ update public.family_members set role = 'owner'
     where user_id = tests.user_id('carol') $$,
  '42501',
  'only owners can grant or revoke the owner role',
  'an admin cannot promote to owner'
);

select throws_ok(
  $$ delete from public.family_members where user_id = tests.user_id('alice') $$,
  '42501',
  'only owners can remove an owner',
  'an admin cannot remove an owner'
);

select throws_ok(
  $$ update public.family_members set family_id = gen_random_uuid()
     where user_id = tests.user_id('carol') $$,
  '42501',
  null,
  'membership cannot move to another family'
);

select tests.authenticate_as('alice');
select throws_ok(
  $$ update public.family_members set role = 'admin'
     where user_id = tests.user_id('alice') $$,
  '23514',
  'a family needs at least one owner',
  'the last owner cannot step down'
);

select lives_ok(
  $$ update public.family_members set role = 'owner'
     where user_id = tests.user_id('bob') $$,
  'an owner promotes a second owner'
);

select lives_ok(
  $$ update public.family_members set role = 'member'
     where user_id = tests.user_id('alice') $$,
  'with two owners one can step down'
);

reset role;
select is(
  (select count(*)::int from public.audit_events where action = 'member.role_changed' and family_id = (select family_id from ctx)),
  2,
  'role changes are audited'
);

select * from finish();
rollback;
