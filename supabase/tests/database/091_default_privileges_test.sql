begin;
select plan(3);

create table public.default_privileges_probe (id int);
create function public.default_privileges_probe_fn()
returns int
language sql
as $$ select 1 $$;

select ok(
  not has_table_privilege('anon', 'public.default_privileges_probe', 'select'),
  'new tables grant nothing to anonymous users'
);

select ok(
  not has_function_privilege('anon', 'public.default_privileges_probe_fn()', 'execute'),
  'new functions are not executable by anonymous users'
);

select ok(
  has_table_privilege('authenticated', 'public.default_privileges_probe', 'select'),
  'authenticated users keep table privileges, still filtered by row level security'
);

select * from finish();
rollback;
