begin;
select plan(11);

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

update public.family_members set birth_date = current_date - interval '35 years'
where user_id = tests.user_id('alice') and family_id = (select family_id from ctx);

insert into public.family_members (family_id, display_name, birth_date)
values
  ((select family_id from ctx), 'Leo', current_date - interval '8 years'),
  ((select other_family_id from ctx), 'Mia', current_date - interval '5 years');

create temporary table people as
select display_name, id from public.family_members where display_name in ('Leo', 'Mia');
grant select on people to authenticated;

select tests.authenticate_as('alice');
select lives_ok(
  $$ insert into public.family_relations (family_id, from_id, to_id, kind)
     values ((select family_id from ctx),
             tests.member_id((select family_id from ctx), 'alice'),
             (select id from people where display_name = 'Leo'), 'parent') $$,
  'an owner records a parent'
);

select throws_ok(
  $$ insert into public.family_relations (family_id, from_id, to_id, kind)
     values ((select family_id from ctx),
             (select id from people where display_name = 'Leo'),
             tests.member_id((select family_id from ctx), 'alice'), 'parent') $$,
  '23514',
  null,
  'a parent must be older than the child'
);

select lives_ok(
  $$ insert into public.family_relations (family_id, from_id, to_id, kind)
     values ((select family_id from ctx),
             least(tests.member_id((select family_id from ctx), 'alice'),
                   tests.member_id((select family_id from ctx), 'carol')),
             greatest(tests.member_id((select family_id from ctx), 'alice'),
                      tests.member_id((select family_id from ctx), 'carol')), 'partner') $$,
  'partners are stored once, in a fixed order'
);

select throws_ok(
  $$ insert into public.family_relations (family_id, from_id, to_id, kind)
     values ((select family_id from ctx),
             greatest(tests.member_id((select family_id from ctx), 'alice'),
                      tests.member_id((select family_id from ctx), 'carol')),
             least(tests.member_id((select family_id from ctx), 'alice'),
                   tests.member_id((select family_id from ctx), 'carol')), 'partner') $$,
  '23514',
  null,
  'the same partnership cannot be stored in both directions'
);

select throws_ok(
  $$ insert into public.family_relations (family_id, from_id, to_id, kind)
     values ((select family_id from ctx),
             tests.member_id((select family_id from ctx), 'alice'),
             tests.member_id((select family_id from ctx), 'alice'), 'parent') $$,
  '23514',
  null,
  'nobody is their own parent'
);

select throws_ok(
  $$ insert into public.family_relations (family_id, from_id, to_id, kind)
     values ((select family_id from ctx),
             tests.member_id((select family_id from ctx), 'alice'),
             (select id from people where display_name = 'Mia'), 'parent') $$,
  '23503',
  null,
  'relations never cross families'
);

select is(
  (select count(*) from public.audit_events where action = 'relation.added'),
  2::bigint,
  'recording a relation is audited'
);

select tests.authenticate_as('carol');
select results_eq(
  $$ select kind::text from public.family_relations order by kind $$,
  $$ values ('parent'::text), ('partner'::text) $$,
  'every member reads the family relations'
);

select is_empty(
  $$ with removed as (delete from public.family_relations returning 1) select * from removed $$,
  'a plain member removes no relation'
);

select tests.authenticate_as('erin');
select is_empty(
  $$ select 1 from public.family_relations $$,
  'an outsider sees no relation'
);

select tests.authenticate_as('alice');
select lives_ok(
  $$ delete from public.family_relations where kind = 'partner' $$,
  'an owner removes a relation'
);

select * from finish();
rollback;
