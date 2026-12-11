begin;
select plan(4);

select tests.create_user('alice');
select tests.create_user('bob');

select tests.authenticate_as('alice');
select lives_ok(
  $$ select public.create_family('Rossi', 'Alice', date '1992-05-24') $$,
  'a person creates a family with their birth date'
);
select is(
  (select birth_date from public.family_members where display_name = 'Alice'),
  date '1992-05-24',
  'the birth date is kept on the owner'
);

select tests.authenticate_as('bob');
select lives_ok(
  $$ select public.create_family('Verdi', 'Bob') $$,
  'the birth date is optional'
);
select is(
  (select birth_date from public.family_members where display_name = 'Bob'),
  null::date,
  'without it the birth date stays empty'
);

select * from finish();
rollback;
