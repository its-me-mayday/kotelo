begin;
select plan(9);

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
  ((select family_id from ctx), tests.member_id((select family_id from ctx), 'carol'), null,
   'Car insurance', 'vehicle.insurance', 'family', false),
  ((select family_id from ctx), tests.member_id((select family_id from ctx), 'carol'),
   tests.member_id((select family_id from ctx), 'carol'),
   'Carol identity card', 'identity', 'personal', true);

insert into public.deadlines (family_id, document_id, created_by, title, due_on, recurrence)
values
  ((select family_id from ctx), null, tests.member_id((select family_id from ctx), 'alice'),
   'Waste tax', current_date + 30, 'yearly'),
  ((select family_id from ctx), (select id from public.documents where title = 'Car insurance'),
   tests.member_id((select family_id from ctx), 'carol'), 'Renew car insurance', current_date + 60, 'yearly'),
  ((select family_id from ctx), (select id from public.documents where title = 'Carol identity card'),
   tests.member_id((select family_id from ctx), 'carol'), 'Renew identity card', current_date + 400, 'none');

create temporary table docs as
select id as identity_card from public.documents where title = 'Carol identity card';
grant select on docs to authenticated;

select tests.authenticate_as('alice');
select results_eq(
  $$ select title from public.deadlines order by due_on $$,
  $$ values ('Waste tax'), ('Renew car insurance') $$,
  'deadlines of personal documents stay hidden from other adults'
);

select tests.authenticate_as('carol');
select results_eq(
  $$ select title from public.deadlines order by due_on $$,
  $$ values ('Waste tax'), ('Renew car insurance'), ('Renew identity card') $$,
  'the subject sees the deadlines of her personal documents'
);

select tests.authenticate_as('vera');
select results_eq(
  $$ select title from public.deadlines order by due_on $$,
  $$ values ('Waste tax'), ('Renew car insurance') $$,
  'a viewer sees family deadlines'
);

select throws_ok(
  $$ insert into public.deadlines (family_id, created_by, title, due_on)
     values ((select family_id from ctx),
             tests.member_id((select family_id from ctx), 'vera'), 'Gym', current_date) $$,
  '42501',
  null,
  'a viewer cannot add deadlines'
);

select tests.authenticate_as('erin');
select is_empty($$ select * from public.deadlines $$, 'an outsider sees no deadline');

select tests.authenticate_as('alice');
select throws_ok(
  $$ insert into public.deadlines (family_id, document_id, created_by, title, due_on)
     values ((select family_id from ctx),
             (select identity_card from docs),
             tests.member_id((select family_id from ctx), 'alice'), 'Spy', current_date) $$,
  '42501',
  null,
  'nobody attaches a deadline to a document they cannot see'
);

select throws_ok(
  $$ insert into public.deadlines (family_id, created_by, title, due_on, remind_days)
     values ((select family_id from ctx),
             tests.member_id((select family_id from ctx), 'alice'), 'Odd', current_date, '{-1}') $$,
  '23514',
  null,
  'reminder offsets must be between 0 and 365 days'
);

select lives_ok(
  $$ update public.deadlines set completed_at = now() where title = 'Waste tax' $$,
  'a member completes a deadline'
);

select tests.authenticate_as('carol');
select throws_ok(
  $$ update public.deadlines set family_id = gen_random_uuid() where title = 'Waste tax' $$,
  '42501',
  null,
  'a deadline cannot move to another family'
);

select * from finish();
rollback;
