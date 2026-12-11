begin;
select plan(16);

select tests.create_user('alice');
select tests.create_user('bob');
select tests.create_user('carol');
select tests.create_user('vera');
select tests.create_user('erin');

select tests.authenticate_as('alice');
select public.create_family('Rossi', 'Alice');

reset role;
create temporary table ctx as
select id as family_id from public.families where name = 'Rossi';
grant select on ctx to authenticated;
select tests.add_member((select family_id from ctx), 'bob', 'admin');
select tests.add_member((select family_id from ctx), 'carol', 'member');
select tests.add_member((select family_id from ctx), 'vera', 'viewer');

insert into public.family_members (family_id, display_name, birth_date)
values ((select family_id from ctx), 'Leo', current_date - interval '8 years');

create temporary table people as
select
  tests.member_id((select family_id from ctx), 'alice') as alice,
  tests.member_id((select family_id from ctx), 'bob') as bob,
  tests.member_id((select family_id from ctx), 'carol') as carol,
  (select id from public.family_members where display_name = 'Leo' and family_id = (select family_id from ctx)) as leo;
grant select on people to authenticated;

insert into public.guardianships (family_id, guardian_id, ward_id)
select (select family_id from ctx), alice, leo from people;

insert into public.documents (family_id, owner_id, subject_id, title, category, visibility, sensitive)
select (select family_id from ctx), carol, null, 'Electricity bill', 'bill', 'family'::public.document_visibility, false from people
union all
select (select family_id from ctx), carol, carol, 'Carol blood test', 'health', 'personal', true from people
union all
select (select family_id from ctx), bob, leo, 'Leo vaccination', 'health', 'personal', true from people
union all
select (select family_id from ctx), carol, null, 'Carol diary', 'note', 'private', false from people
union all
select (select family_id from ctx), carol, null, 'Carol contract', 'contract', 'shared', false from people;

insert into public.document_shares (document_id, family_id, member_id)
select d.id, d.family_id, p.bob
from public.documents d, people p
where d.title = 'Carol contract';

select tests.authenticate_as('alice');
select results_eq(
  $$ select title from public.documents order by title $$,
  $$ values ('Electricity bill'), ('Leo vaccination') $$,
  'the owner sees family documents and those of the child she guards, not adults'' personal ones'
);

select tests.authenticate_as('bob');
select results_eq(
  $$ select title from public.documents order by title $$,
  $$ values ('Carol contract'), ('Electricity bill'), ('Leo vaccination') $$,
  'an admin sees family documents, documents he owns and documents shared with him'
);

select tests.authenticate_as('carol');
select results_eq(
  $$ select title from public.documents order by title $$,
  $$ values ('Carol blood test'), ('Carol contract'), ('Carol diary'), ('Electricity bill') $$,
  'a member sees her personal, private and shared documents'
);

select tests.authenticate_as('vera');
select results_eq(
  $$ select title from public.documents order by title $$,
  $$ values ('Electricity bill') $$,
  'a viewer sees only family documents'
);

select tests.authenticate_as('erin');
select is_empty($$ select * from public.documents $$, 'an outsider sees no document');

select tests.authenticate_as('vera');
select throws_ok(
  $$ insert into public.documents (family_id, owner_id, title, category)
     values ((select family_id from ctx),
             tests.member_id((select family_id from ctx), 'vera'), 'Note', 'note') $$,
  '42501',
  null,
  'a viewer cannot add documents'
);

select tests.authenticate_as('carol');
select throws_ok(
  $$ insert into public.documents (family_id, owner_id, title, category)
     values ((select family_id from ctx), (select alice from people), 'Fake', 'note') $$,
  '42501',
  null,
  'nobody adds documents on behalf of someone else'
);

select throws_ok(
  $$ insert into public.documents (family_id, owner_id, title, category, visibility, sensitive)
     values ((select family_id from ctx), (select carol from people), 'X-ray', 'health', 'family', true) $$,
  '23514',
  null,
  'a sensitive document is never visible to the whole family'
);

select throws_ok(
  $$ insert into public.documents (family_id, owner_id, title, category, visibility)
     values ((select family_id from ctx), (select carol from people), 'Orphan', 'note', 'personal') $$,
  '23514',
  null,
  'a personal document needs a subject'
);

select lives_ok(
  $$ insert into public.documents (family_id, owner_id, title, category)
     values ((select family_id from ctx), (select carol from people), 'Car tax', 'vehicle.tax') $$,
  'a member adds her own document'
);

select tests.authenticate_as('bob');
update public.documents set title = 'Electricity bill 2026' where title = 'Electricity bill';
update public.documents set title = 'Read by admin' where title = 'Carol diary';
reset role;
select results_eq(
  $$ select title from public.documents where title in ('Electricity bill 2026', 'Carol diary') order by title $$,
  $$ values ('Carol diary'), ('Electricity bill 2026') $$,
  'an admin edits family documents but not private ones'
);

select tests.authenticate_as('alice');
select throws_ok(
  $$ insert into public.document_shares (document_id, family_id, member_id)
     values ((select id from public.documents where title = 'Leo vaccination'),
             (select family_id from ctx), (select alice from people)) $$,
  '42501',
  null,
  'only editors of a document share it'
);

select tests.authenticate_as('carol');
select throws_ok(
  $$ update public.documents set owner_id = (select alice from people) where title = 'Car tax' $$,
  '42501',
  null,
  'ownership of a document cannot be transferred by an update'
);

select lives_ok(
  $$ update public.documents set visibility = 'family' where title = 'Carol contract' $$,
  'the owner changes the visibility of her document'
);

reset role;
select is(
  (select count(*)::int from public.audit_events where action = 'document.visibility_changed' and family_id = (select family_id from ctx)),
  1,
  'visibility changes are audited'
);

select tests.authenticate_as('carol');
delete from public.documents where title = 'Leo vaccination';
reset role;
select is(
  (select count(*)::int from public.documents where title = 'Leo vaccination'),
  1,
  'a member cannot delete a document she does not own'
);

select * from finish();
rollback;
