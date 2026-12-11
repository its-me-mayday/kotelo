begin;
select plan(24);

select tests.create_user('alice');
select tests.create_user('carol');
select tests.create_user('vera');
select tests.create_user('erin');

select tests.authenticate_as('alice');
select public.create_family('Rossi', 'Alice');

reset role;
create temporary table ctx as
select id as family_id from public.families where name = 'Rossi';
grant select on ctx to authenticated;
select tests.add_member((select family_id from ctx), 'carol', 'member');
select tests.add_member((select family_id from ctx), 'vera', 'viewer');

insert into public.documents (family_id, owner_id, subject_id, title, category, visibility, sensitive)
values
  ((select family_id from ctx), tests.member_id((select family_id from ctx), 'alice'), null,
   'Electricity contract', 'contract', 'family', false),
  ((select family_id from ctx), tests.member_id((select family_id from ctx), 'carol'),
   tests.member_id((select family_id from ctx), 'carol'),
   'Carol gym', 'contract', 'private', false);

create temporary table docs as
select
  (select id from public.documents where title = 'Electricity contract') as electricity,
  (select id from public.documents where title = 'Carol gym') as gym;
grant select on docs to authenticated;

select tests.authenticate_as('alice');
select lives_ok(
  $$ insert into public.homes (family_id, name, address, is_primary, created_by)
     values ((select family_id from ctx), 'Home', 'Via Roma 1, Milano', true,
             tests.member_id((select family_id from ctx), 'alice')) $$,
  'a member adds the family home'
);

select throws_ok(
  $$ insert into public.homes (family_id, name, is_primary, created_by)
     values ((select family_id from ctx), 'Seaside', true,
             tests.member_id((select family_id from ctx), 'alice')) $$,
  '23505',
  null,
  'a family has one primary home'
);

select lives_ok(
  $$ insert into public.contracts (
       family_id, document_id, home_id, kind, provider, installment_cents, frequency, created_by)
     values ((select family_id from ctx), (select electricity from docs),
             (select id from public.homes where name = 'Home'), 'electricity', 'Energia Verde',
             8735, 'bimonthly', tests.member_id((select family_id from ctx), 'alice')) $$,
  'a member files a utility in the home'
);

select throws_ok(
  $$ insert into public.contracts (family_id, document_id, kind, provider, created_by)
     values ((select family_id from ctx), (select electricity from docs), 'water', 'Acque',
             tests.member_id((select family_id from ctx), 'alice')) $$,
  '23514',
  null,
  'a contract belongs to a home or to a person'
);

select lives_ok(
  $$ insert into public.deadlines (family_id, document_id, created_by, title, due_on, recurrence)
     values ((select family_id from ctx), (select electricity from docs),
             tests.member_id((select family_id from ctx), 'alice'), 'Electricity', current_date, 'bimonthly') $$,
  'deadlines can repeat every two months'
);

select lives_ok(
  $$ update public.contracts set payment_method = 'direct_debit' where provider = 'Energia Verde' $$,
  'a contract records that it is paid by direct debit'
);

select lives_ok(
  $$ insert into public.deadlines (family_id, document_id, created_by, title, due_on, recurrence, auto_pay)
     values ((select family_id from ctx), (select electricity from docs),
             tests.member_id((select family_id from ctx), 'alice'), 'Electricity debit', current_date, 'bimonthly', true) $$,
  'a deadline can be paid automatically'
);

select lives_ok(
  $$ update public.contracts
       set terminated_on = current_date + 30, termination_document_id = (select electricity from docs)
     where provider = 'Energia Verde' $$,
  'a contract can be closed by a termination letter'
);

select is(
  (select terminated_on from public.contracts where provider = 'Energia Verde'),
  current_date + 30,
  'the contract remembers until when it stays active'
);

select is(
  (select repeat_until from public.deadlines where title = 'Electricity debit'),
  current_date + 30,
  'closing a contract stops its recurring deadlines on that day'
);

select lives_ok(
  $$ insert into public.deadlines (family_id, document_id, created_by, title, due_on, recurrence)
     values ((select family_id from ctx), (select electricity from docs),
             tests.member_id((select family_id from ctx), 'alice'), 'One-off fee', current_date, 'none') $$,
  'a one-off deadline can sit on the same document'
);

select is(
  (select repeat_until from public.deadlines where title = 'One-off fee'),
  null::date,
  'only recurring deadlines are stopped'
);

select throws_ok(
  $$ update public.deadlines set repeat_until = current_date where title = 'One-off fee' $$,
  '42501',
  null,
  'the end of a series cannot be set by hand'
);

select tests.authenticate_as('carol');
select lives_ok(
  $$ insert into public.contracts (
       family_id, document_id, member_id, kind, provider, installment_cents, frequency, created_by)
     values ((select family_id from ctx), (select gym from docs),
             tests.member_id((select family_id from ctx), 'carol'), 'gym', 'FitClub', 3900,
             'monthly', tests.member_id((select family_id from ctx), 'carol')) $$,
  'a member files her own subscription'
);

select tests.authenticate_as('alice');
select results_eq(
  $$ select provider from public.contracts order by provider $$,
  $$ values ('Energia Verde'::text) $$,
  'contracts of private documents stay hidden'
);

select tests.authenticate_as('vera');
select results_eq(
  $$ select name from public.homes $$,
  $$ values ('Home'::text) $$,
  'a viewer sees the family homes'
);

select throws_ok(
  $$ insert into public.homes (family_id, name, created_by)
     values ((select family_id from ctx), 'Garage',
             tests.member_id((select family_id from ctx), 'vera')) $$,
  '42501',
  null,
  'a viewer cannot add homes'
);

select tests.authenticate_as('erin');
select is_empty(
  $$ select 1 from public.homes union all select 1 from public.contracts $$,
  'an outsider sees no home and no contract'
);

select tests.authenticate_as('alice');
select throws_ok(
  $$ delete from public.homes where name = 'Home' $$,
  '23503',
  null,
  'a home with contracts cannot disappear'
);

select lives_ok(
  $$ update public.homes set latitude = 45.464211, longitude = 9.191383,
       place_ref = 'osm:node:123' where name = 'Home' $$,
  'a home is anchored to a real place'
);

select throws_ok(
  $$ update public.homes set latitude = 45.5, longitude = null where name = 'Home' $$,
  '23514',
  null,
  'a place has both coordinates'
);

select throws_ok(
  $$ update public.homes set latitude = 95, longitude = 9, place_ref = 'x' where name = 'Home' $$,
  '23514',
  null,
  'coordinates stay on the planet'
);

select lives_ok(
  $$ insert into public.documents (family_id, owner_id, title, category, visibility, contract_id)
     select (select family_id from ctx), tests.member_id((select family_id from ctx), 'alice'),
            'Bolletta ottobre', 'bill.electricity', 'family', id
     from public.contracts where provider = 'Energia Verde' $$,
  'a bill is linked to the contract it belongs to'
);

select throws_ok(
  $$ insert into public.documents (family_id, owner_id, title, category, visibility, contract_id)
     values ((select family_id from ctx), tests.member_id((select family_id from ctx), 'alice'),
             'Bolletta finta', 'bill.electricity', 'family', gen_random_uuid()) $$,
  '23503',
  null,
  'a bill cannot point to a contract that does not exist'
);

select * from finish();
rollback;
