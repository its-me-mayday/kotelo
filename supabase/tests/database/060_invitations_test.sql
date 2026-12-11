begin;
select plan(20);

select tests.create_user('alice');
select tests.create_user('carol');
select tests.create_user('frank');
select tests.create_user('gina');
select tests.create_user('hugo', false);
select tests.create_user('mallory');

select tests.authenticate_as('alice');
select public.create_family('Rossi', 'Alice');

reset role;
create temporary table ctx as
select id as family_id from public.families where name = 'Rossi';
grant select on ctx to authenticated;
select tests.add_member((select family_id from ctx), 'carol', 'member');

create temporary table tokens (name text primary key, token text);
grant select, insert on tokens to authenticated;

select tests.authenticate_as('alice');
insert into tokens
select 'frank', public.create_invitation((select family_id from ctx), ' Frank@Test.Kotelo ', 'Frank', 'member');
insert into tokens
select 'hugo', public.create_invitation((select family_id from ctx), 'hugo@test.kotelo', 'Hugo', 'member');
insert into tokens
select 'gina', public.create_invitation((select family_id from ctx), 'gina@test.kotelo', 'Gina', 'viewer');

reset role;
select is(
  (select email from public.invitations where display_name = 'Frank'),
  'frank@test.kotelo',
  'invitation emails are normalized'
);

select is(
  (select count(*)::int from public.invitations where token_hash = convert_to((select token from tokens where name = 'frank'), 'UTF8')),
  0,
  'the raw token is never stored'
);

select ok(
  (select expires_at between now() + interval '71 hours' and now() + interval '73 hours'
   from public.invitations where display_name = 'Frank'),
  'invitations expire after 72 hours'
);

select tests.authenticate_as('carol');
select throws_ok(
  $$ select public.create_invitation((select family_id from ctx), 'x@test.kotelo', 'X', 'member') $$,
  '42501',
  'only owners and admins invite members',
  'a plain member cannot invite'
);

select is_empty($$ select id from public.invitations $$, 'a plain member cannot read invitations');

select tests.authenticate_as('alice');
select throws_ok(
  $$ select token_hash from public.invitations $$,
  '42501',
  null,
  'token hashes are unreadable even for owners'
);

select throws_ok(
  $$ select public.create_invitation((select family_id from ctx), 'carol@test.kotelo', 'Carol', 'member') $$,
  '23505',
  'this person is already a member',
  'existing members cannot be invited again'
);

select throws_ok(
  $$ select public.create_invitation((select family_id from ctx), 'z@test.kotelo', 'Z', 'owner') $$,
  '23514',
  null,
  'nobody is invited directly as owner'
);

select tests.authenticate_as('mallory');
select throws_ok(
  $$ select public.accept_invitation((select token from tokens where name = 'frank')) $$,
  '22023',
  'invitation is not valid',
  'a token is useless to someone with a different email'
);

select tests.authenticate_as('hugo');
select throws_ok(
  $$ select public.accept_invitation((select token from tokens where name = 'hugo')) $$,
  '22023',
  'invitation is not valid',
  'an unverified email cannot accept'
);

select tests.authenticate_as('frank');
select throws_ok(
  $$ select public.accept_invitation('not-a-real-token') $$,
  '22023',
  'invitation is not valid',
  'an unknown token is rejected'
);

select lives_ok(
  $$ select public.accept_invitation((select token from tokens where name = 'frank')) $$,
  'the invited person accepts with the verified email'
);

select is_empty(
  $$ select * from public.families $$,
  'a pending member does not see the family before approval'
);

select throws_ok(
  $$ select public.accept_invitation((select token from tokens where name = 'frank')) $$,
  '22023',
  'invitation is not valid',
  'an invitation works only once'
);

reset role;
update public.invitations set expires_at = now() - interval '1 minute' where display_name = 'Gina';
select tests.authenticate_as('gina');
select throws_ok(
  $$ select public.accept_invitation((select token from tokens where name = 'gina')) $$,
  '22023',
  'invitation is not valid',
  'an expired invitation is rejected'
);

select tests.authenticate_as('alice');
insert into tokens
select 'mallory', public.create_invitation((select family_id from ctx), 'mallory@test.kotelo', 'Mallory', 'member');
select lives_ok(
  $$ select public.revoke_invitation((select id from public.invitations where display_name = 'Mallory')) $$,
  'an owner revokes an open invitation'
);

select tests.authenticate_as('mallory');
select throws_ok(
  $$ select public.accept_invitation((select token from tokens where name = 'mallory')) $$,
  '22023',
  'invitation is not valid',
  'a revoked invitation is rejected'
);

select tests.authenticate_as('carol');
select throws_ok(
  $$ select public.approve_member(tests.member_id((select family_id from ctx), 'frank')) $$,
  '42501',
  'only owners approve pending members',
  'only owners approve new members'
);

select tests.authenticate_as('alice');
select public.approve_member(tests.member_id((select family_id from ctx), 'frank'));
select tests.authenticate_as('frank');
select results_eq(
  $$ select name from public.families $$,
  $$ values ('Rossi') $$,
  'an approved member sees the family'
);

reset role;
select results_eq(
  $$ select action from public.audit_events
     where family_id = (select family_id from ctx)
       and (action like 'invitation.%' or action = 'member.approved')
     order by id $$,
  $$ values ('invitation.created'), ('invitation.created'), ('invitation.created'),
            ('invitation.accepted'), ('invitation.created'), ('invitation.revoked'),
            ('member.approved') $$,
  'the invitation flow is audited'
);

select * from finish();
rollback;
