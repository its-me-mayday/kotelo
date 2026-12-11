begin;
select plan(16);

select tests.create_user('alice');
select tests.create_user('carol');
select tests.create_user('vera');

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
   'Shared contract', 'contract', 'family', false),
  ((select family_id from ctx), tests.member_id((select family_id from ctx), 'alice'), null,
   'Alice payslip', 'payslip', 'private', true);

create temporary table docs as
select
  (select id from public.documents where title = 'Shared contract') as shared,
  (select id from public.documents where title = 'Alice payslip') as payslip;
grant select on docs to authenticated;

select tests.authenticate_as('alice');
select lives_ok(
  $$ insert into public.facts (family_id, document_id, module, kind, value_number, unit, status, created_by)
     values ((select family_id from ctx), (select shared from docs), 'home',
             'contract.monthly_cost', 87.35, 'EUR', 'documented',
             tests.member_id((select family_id from ctx), 'alice')) $$,
  'a member records a fact read from a document'
);

select lives_ok(
  $$ insert into public.facts (family_id, document_id, subject_id, module, kind, value_number, unit, status, created_by)
     values ((select family_id from ctx), (select payslip from docs),
             tests.member_id((select family_id from ctx), 'alice'), 'work',
             'payslip.net_monthly', 1850, 'EUR', 'documented',
             tests.member_id((select family_id from ctx), 'alice')) $$,
  'a fact can come from a private document'
);

select throws_ok(
  $$ insert into public.facts (family_id, module, kind, value_text, status, created_by)
     values ((select family_id from ctx), 'home', 'contract.provider', 'Acme', 'documented',
             tests.member_id((select family_id from ctx), 'alice')) $$,
  '23514',
  null,
  'a documented fact points to its document'
);

select throws_ok(
  $$ insert into public.facts (family_id, module, kind, status, created_by)
     values ((select family_id from ctx), 'home', 'contract.provider', 'declared',
             tests.member_id((select family_id from ctx), 'alice')) $$,
  '23514',
  null,
  'a fact carries a value'
);

select lives_ok(
  $$ insert into public.facts (family_id, subject_id, module, kind, value_text, status, created_by)
     values ((select family_id from ctx), tests.member_id((select family_id from ctx), 'carol'),
             'work', 'work.employer', 'Acme', 'declared',
             tests.member_id((select family_id from ctx), 'alice')) $$,
  'a declared fact needs no document'
);

select lives_ok(
  $$ insert into public.facts (family_id, document_id, module, kind, value_number, status, version, supersedes, created_by)
     values ((select family_id from ctx), (select shared from docs), 'home', 'contract.monthly_cost',
             91.10, 'documented', 2,
             (select id from public.facts where kind = 'contract.monthly_cost'),
             tests.member_id((select family_id from ctx), 'alice')) $$,
  'a correction is recorded as the next version'
);

select throws_ok(
  $$ insert into public.facts (family_id, document_id, module, kind, value_number, status, version, supersedes, created_by)
     values ((select family_id from ctx), (select shared from docs), 'home', 'contract.monthly_cost',
             95, 'documented', 3,
             (select id from public.facts where kind = 'contract.monthly_cost' and version = 1),
             tests.member_id((select family_id from ctx), 'alice')) $$,
  null,
  null,
  'a version has a single successor and numbers follow each other'
);

select throws_ok(
  $$ insert into public.facts (family_id, document_id, module, kind, value_number, status, version, supersedes, created_by)
     values ((select family_id from ctx), (select shared from docs), 'home', 'contract.provider_fee',
             1, 'documented', 3,
             (select id from public.facts where kind = 'contract.monthly_cost' and version = 2),
             tests.member_id((select family_id from ctx), 'alice')) $$,
  '23514',
  null,
  'a version cannot change what the fact is about'
);

select is(
  (select count(*) from public.facts where document_id = (select payslip from docs)),
  1::bigint,
  'the author sees the fact of a private document'
);

select tests.authenticate_as('carol');
select is(
  (select count(*) from public.facts where document_id = (select payslip from docs)),
  0::bigint,
  'another member does not see facts of a private document'
);

select is(
  (select count(*) from public.facts where kind = 'work.employer'),
  1::bigint,
  'the subject sees what was declared about them'
);

select tests.authenticate_as('vera');
select is(
  (select count(*) from public.facts where kind = 'work.employer'),
  0::bigint,
  'a declared fact stays between its author and its subject'
);

select is(
  (select count(*) from public.facts where kind = 'contract.monthly_cost'),
  2::bigint,
  'a viewer reads facts of family documents'
);

select throws_ok(
  $$ insert into public.facts (family_id, document_id, module, kind, value_number, status, created_by)
     values ((select family_id from ctx), (select shared from docs), 'home', 'contract.x', 1,
             'documented', tests.member_id((select family_id from ctx), 'vera')) $$,
  '42501',
  null,
  'a viewer does not record facts'
);

select tests.authenticate_as('alice');
select is(
  (select count(*) from public.audit_events where action = 'fact.recorded'),
  4::bigint,
  'recording a fact is audited'
);

reset role;
delete from public.documents where id = (select shared from docs);
select is(
  (select count(*) from public.facts where document_id = (select shared from docs)),
  0::bigint,
  'facts leave with their document'
);

select * from finish();
rollback;
