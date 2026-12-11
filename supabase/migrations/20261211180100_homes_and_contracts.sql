create table public.homes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  address text check (address is null or char_length(address) <= 200),
  is_primary boolean not null default false,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint homes_id_family_key unique (id, family_id),
  constraint homes_creator_fkey foreign key (created_by, family_id)
    references public.family_members (id, family_id) on delete restrict
);

create unique index homes_one_primary_idx on public.homes (family_id) where is_primary;

create type public.contract_kind as enum (
  'electricity', 'gas', 'water', 'internet', 'waste', 'mortgage', 'rent', 'condominium',
  'home_insurance', 'mobile', 'car_insurance', 'health_insurance', 'gym', 'subscription', 'other'
);

create type public.payment_frequency as enum (
  'monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly', 'once'
);

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  document_id uuid not null,
  home_id uuid,
  member_id uuid,
  kind public.contract_kind not null,
  provider text not null check (char_length(btrim(provider)) between 1 and 120),
  reference text check (reference is null or char_length(reference) <= 80),
  starts_on date,
  ends_on date,
  auto_renew boolean not null default false,
  notice_days smallint check (notice_days is null or notice_days between 0 and 730),
  installment_cents bigint check (installment_cents is null or installment_cents >= 0),
  frequency public.payment_frequency,
  installments smallint check (installments is null or installments between 1 and 600),
  next_due_on date,
  highlights text[] not null default '{}' check (
    cardinality(highlights) <= 6
    and coalesce(length(array_to_string(highlights, '')), 0) <= 1500
  ),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contracts_one_owner check ((home_id is null) <> (member_id is null)),
  constraint contracts_dates_ordered check (ends_on is null or starts_on is null or ends_on >= starts_on),
  constraint contracts_document_fkey foreign key (document_id, family_id)
    references public.documents (id, family_id) on delete cascade,
  constraint contracts_home_fkey foreign key (home_id, family_id)
    references public.homes (id, family_id) on delete restrict,
  constraint contracts_member_fkey foreign key (member_id, family_id)
    references public.family_members (id, family_id) on delete cascade,
  constraint contracts_creator_fkey foreign key (created_by, family_id)
    references public.family_members (id, family_id) on delete restrict
);

create index contracts_family_idx on public.contracts (family_id);
create index contracts_home_idx on public.contracts (home_id) where home_id is not null;
create index contracts_member_idx on public.contracts (member_id) where member_id is not null;
create index contracts_document_idx on public.contracts (document_id);

create trigger homes_touch_updated_at
before update on public.homes
for each row execute function private.touch_updated_at();

create trigger contracts_touch_updated_at
before update on public.contracts
for each row execute function private.touch_updated_at();

alter table public.homes enable row level security;
alter table public.contracts enable row level security;

revoke all on public.homes, public.contracts from anon, authenticated;

grant select, delete on public.homes to authenticated;
grant insert (id, family_id, name, address, is_primary, created_by) on public.homes to authenticated;
grant update (name, address, is_primary) on public.homes to authenticated;

grant select, delete on public.contracts to authenticated;
grant insert (
  id, family_id, document_id, home_id, member_id, kind, provider, reference, starts_on, ends_on,
  auto_renew, notice_days, installment_cents, frequency, installments, next_due_on, highlights,
  created_by
) on public.contracts to authenticated;
grant update (
  home_id, member_id, kind, provider, reference, starts_on, ends_on, auto_renew, notice_days,
  installment_cents, frequency, installments, next_due_on, highlights
) on public.contracts to authenticated;

create policy "members see their homes"
on public.homes for select to authenticated
using (private.is_member(family_id));

create policy "contributors add homes"
on public.homes for insert to authenticated
with check (
  private.has_role(family_id, '{owner,admin,member}')
  and created_by = private.member_id(family_id)
);

create policy "contributors update homes"
on public.homes for update to authenticated
using (private.has_role(family_id, '{owner,admin,member}'))
with check (private.has_role(family_id, '{owner,admin,member}'));

create policy "owners and admins remove homes"
on public.homes for delete to authenticated
using (private.has_role(family_id, '{owner,admin}'));

create policy "members see contracts of documents they may see"
on public.contracts for select to authenticated
using (private.can_view_deadline(family_id, document_id));

create policy "contributors add contracts"
on public.contracts for insert to authenticated
with check (
  private.can_edit_deadline(family_id, document_id)
  and created_by = private.member_id(family_id)
);

create policy "contributors update contracts"
on public.contracts for update to authenticated
using (private.can_edit_deadline(family_id, document_id))
with check (private.can_edit_deadline(family_id, document_id));

create policy "contributors remove contracts"
on public.contracts for delete to authenticated
using (private.can_edit_deadline(family_id, document_id));
