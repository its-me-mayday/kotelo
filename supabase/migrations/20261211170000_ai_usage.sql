create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  member_id uuid not null,
  purpose text not null check (purpose in ('read_document')),
  provider text not null check (provider ~ '^[a-z][a-z0-9-]{0,31}$'),
  model text not null check (char_length(model) between 1 and 80),
  outcome text not null check (outcome in ('ok', 'declined', 'failed')),
  cached_input_tokens integer not null check (cached_input_tokens >= 0),
  uncached_input_tokens integer not null check (uncached_input_tokens >= 0),
  output_tokens integer not null check (output_tokens >= 0),
  cost_usd numeric(14, 9) check (cost_usd >= 0),
  peak boolean not null,
  duration_ms integer not null check (duration_ms >= 0),
  created_at timestamptz not null default now(),
  constraint ai_usage_member_fkey foreign key (member_id, family_id)
    references public.family_members (id, family_id) on delete cascade
);

create index ai_usage_family_created_idx on public.ai_usage (family_id, created_at desc);

alter table public.ai_usage enable row level security;

revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;
grant insert (
  family_id, member_id, purpose, provider, model, outcome,
  cached_input_tokens, uncached_input_tokens, output_tokens, cost_usd, peak, duration_ms
) on public.ai_usage to authenticated;

create policy "owners and admins read ai usage"
on public.ai_usage for select to authenticated
using (private.has_role(family_id, '{owner,admin}'));

create policy "contributors record their own ai usage"
on public.ai_usage for insert to authenticated
with check (
  member_id = private.member_id(family_id)
  and private.has_role(family_id, '{owner,admin,member}')
);
