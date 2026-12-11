begin;
select plan(10);

select tests.create_user('alice');
select tests.create_user('carol');
select tests.create_user('erin');

select tests.authenticate_as('alice');
select public.create_family('Rossi', 'Alice');
select public.create_family('Verdi', 'Alice');

reset role;
create temporary table ctx as
select
  (select id from public.families where name = 'Rossi') as family_id,
  (select id from public.families where name = 'Verdi') as other_family_id;
grant select on ctx to authenticated;
select tests.add_member((select family_id from ctx), 'carol', 'member');

insert into public.family_members (family_id, display_name, birth_date)
values
  ((select family_id from ctx), 'Leo', current_date - interval '8 years'),
  ((select family_id from ctx), 'Sara', current_date - interval '18 years'),
  ((select family_id from ctx), 'Nonno', null),
  ((select other_family_id from ctx), 'Mia', current_date - interval '5 years');

create temporary table people as
select display_name, id from public.family_members
where user_id is null and family_id in (select family_id from ctx union all select other_family_id from ctx);
grant select on people to authenticated;

select tests.authenticate_as('alice');
select lives_ok(
  $$ insert into public.guardianships (family_id, guardian_id, ward_id)
     values (
       (select family_id from ctx),
       tests.member_id((select family_id from ctx), 'alice'),
       (select id from people where display_name = 'Leo')
     ) $$,
  'an owner grants guardianship of a child'
);

select ok(
  private.guards(
    tests.member_id((select family_id from ctx), 'alice'),
    (select id from people where display_name = 'Leo')
  ),
  'the guardian guards a minor'
);

insert into public.guardianships (family_id, guardian_id, ward_id)
values (
  (select family_id from ctx),
  tests.member_id((select family_id from ctx), 'alice'),
  (select id from people where display_name = 'Sara')
);

select ok(
  not private.guards(
    tests.member_id((select family_id from ctx), 'alice'),
    (select id from people where display_name = 'Sara')
  ),
  'guardianship ends on the eighteenth birthday'
);

insert into public.guardianships (family_id, guardian_id, ward_id)
values (
  (select family_id from ctx),
  tests.member_id((select family_id from ctx), 'alice'),
  (select id from people where display_name = 'Nonno')
);

select ok(
  not private.guards(
    tests.member_id((select family_id from ctx), 'alice'),
    (select id from people where display_name = 'Nonno')
  ),
  'without a birth date nobody is treated as a minor'
);

select ok(
  not private.guards(
    tests.member_id((select family_id from ctx), 'carol'),
    (select id from people where display_name = 'Leo')
  ),
  'another member does not guard the child'
);

select throws_ok(
  $$ insert into public.guardianships (family_id, guardian_id, ward_id)
     values (
       (select family_id from ctx),
       tests.member_id((select family_id from ctx), 'alice'),
       (select id from people where display_name = 'Mia')
     ) $$,
  '23503',
  null,
  'a ward must belong to the same family'
);

select throws_ok(
  $$ insert into public.guardianships (family_id, guardian_id, ward_id)
     values (
       (select family_id from ctx),
       tests.member_id((select family_id from ctx), 'alice'),
       tests.member_id((select family_id from ctx), 'alice')
     ) $$,
  '23514',
  null,
  'nobody is their own guardian'
);

select tests.authenticate_as('carol');
select throws_ok(
  $$ insert into public.guardianships (family_id, guardian_id, ward_id)
     values (
       (select family_id from ctx),
       tests.member_id((select family_id from ctx), 'carol'),
       (select id from people where display_name = 'Leo')
     ) $$,
  '42501',
  null,
  'a plain member cannot grant guardianship'
);

select tests.authenticate_as('erin');
select is_empty($$ select * from public.guardianships $$, 'an outsider sees no guardianship');

reset role;
select is(
  (select count(*)::int from public.audit_events where action = 'guardianship.granted' and family_id = (select family_id from ctx)),
  3,
  'granted guardianships are audited'
);

select * from finish();
rollback;
