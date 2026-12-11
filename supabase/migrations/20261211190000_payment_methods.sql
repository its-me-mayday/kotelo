create type public.payment_method as enum (
  'direct_debit', 'bank_transfer', 'postal_slip', 'card', 'cash', 'other'
);

alter table public.contracts add column payment_method public.payment_method;
alter table public.deadlines add column auto_pay boolean not null default false;

grant insert (payment_method), update (payment_method) on public.contracts to authenticated;
grant insert (auto_pay), update (auto_pay) on public.deadlines to authenticated;
