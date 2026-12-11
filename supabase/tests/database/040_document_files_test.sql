begin;
select plan(9);

select tests.create_user('alice');
select tests.create_user('carol');
select tests.create_user('erin');

select tests.authenticate_as('alice');
select public.create_family('Rossi', 'Alice');

reset role;
create temporary table ctx as
select id as family_id from public.families where name = 'Rossi';
grant select on ctx to authenticated;
select tests.add_member((select family_id from ctx), 'carol', 'member');

insert into public.documents (family_id, owner_id, title, category, visibility)
values
  ((select family_id from ctx), tests.member_id((select family_id from ctx), 'carol'),
   'Electricity bill', 'bill', 'family'),
  ((select family_id from ctx), tests.member_id((select family_id from ctx), 'carol'),
   'Carol diary', 'note', 'private');

create temporary table paths as
select
  (select family_id from ctx)::text || '/' || (select id from public.documents where title = 'Electricity bill')::text || '/page-1.pdf' as bill,
  (select family_id from ctx)::text || '/' || (select id from public.documents where title = 'Carol diary')::text || '/page-1.pdf' as diary;
grant select on paths to authenticated;

select ok(
  (select public from storage.buckets where id = 'documents') = false,
  'the documents bucket is private'
);

select tests.authenticate_as('carol');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) select 'documents', bill from paths $$,
  'the owner uploads a file to her document'
);

select lives_ok(
  $$ insert into storage.objects (bucket_id, name) select 'documents', diary from paths $$,
  'the owner uploads a file to her private document'
);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     select 'documents', (select family_id from ctx)::text || '/' || gen_random_uuid()::text || '/x.pdf' $$,
  '42501',
  null,
  'files must belong to an existing document'
);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('documents', 'loose-file.pdf') $$,
  '42501',
  null,
  'files outside the family and document folders are rejected'
);

select tests.authenticate_as('alice');
select results_eq(
  $$ select name from storage.objects where bucket_id = 'documents' $$,
  $$ select bill from paths $$,
  'another member downloads family files but not private ones'
);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     select 'documents', replace(diary, 'page-1', 'page-2') from paths $$,
  '42501',
  null,
  'nobody adds files to a document they cannot edit'
);

select tests.authenticate_as('erin');
select is_empty(
  $$ select * from storage.objects where bucket_id = 'documents' $$,
  'an outsider sees no file'
);

select tests.authenticate_as_anon();
select is_empty(
  $$ select * from storage.objects where bucket_id = 'documents' $$,
  'anonymous users see no file'
);

select * from finish();
rollback;
