begin;
select plan(8);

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

select tests.authenticate_as('carol');
select lives_ok(
  $$ insert into public.ai_usage (
       family_id, member_id, purpose, provider, model, outcome,
       cached_input_tokens, uncached_input_tokens, output_tokens, cost_usd, peak, duration_ms)
     values ((select family_id from ctx), tests.member_id((select family_id from ctx), 'carol'),
             'read_document', 'deepseek', 'deepseek-flash', 'ok', 640, 260, 120, 0.00011292, false, 1500) $$,
  'a member records the cost of her own reading'
);

select lives_ok(
  $$ insert into public.ai_usage (
       family_id, member_id, purpose, provider, model, outcome,
       cached_input_tokens, uncached_input_tokens, output_tokens, cost_usd, peak, duration_ms)
     values ((select family_id from ctx), tests.member_id((select family_id from ctx), 'carol'),
             'answer_question', 'deepseek', 'deepseek-flash', 'ok', 900, 100, 80, 0.0001, false, 900) $$,
  'a member records the cost of a question'
);

select throws_ok(
  $$ insert into public.ai_usage (
       family_id, member_id, purpose, provider, model, outcome,
       cached_input_tokens, uncached_input_tokens, output_tokens, cost_usd, peak, duration_ms)
     values ((select family_id from ctx), tests.member_id((select family_id from ctx), 'alice'),
             'read_document', 'deepseek', 'deepseek-flash', 'ok', 1, 1, 1, 0, false, 1) $$,
  '42501',
  null,
  'nobody records usage in the name of someone else'
);

select is_empty($$ select * from public.ai_usage $$, 'members do not read the family ai costs');

select tests.authenticate_as('alice');
select results_eq(
  $$ select purpose, output_tokens from public.ai_usage order by output_tokens desc $$,
  $$ values ('read_document'::text, 120), ('answer_question'::text, 80) $$,
  'owners read the family ai costs'
);

select throws_ok(
  $$ update public.ai_usage set cost_usd = 0 $$,
  '42501',
  null,
  'recorded costs cannot be rewritten'
);

select tests.authenticate_as('vera');
select throws_ok(
  $$ insert into public.ai_usage (
       family_id, member_id, purpose, provider, model, outcome,
       cached_input_tokens, uncached_input_tokens, output_tokens, cost_usd, peak, duration_ms)
     values ((select family_id from ctx), tests.member_id((select family_id from ctx), 'vera'),
             'read_document', 'deepseek', 'deepseek-flash', 'ok', 1, 1, 1, 0, false, 1) $$,
  '42501',
  null,
  'a viewer cannot ask Oiva to read'
);

select tests.authenticate_as('erin');
select is_empty($$ select * from public.ai_usage $$, 'an outsider sees no ai cost');

select * from finish();
rollback;
