alter table public.contracts add constraint contracts_id_family_key unique (id, family_id);

alter table public.documents
  add column contract_id uuid,
  add constraint documents_contract_fkey foreign key (contract_id, family_id)
    references public.contracts (id, family_id) on delete set null (contract_id);

create index documents_contract_idx on public.documents (contract_id) where contract_id is not null;

grant insert (contract_id) on public.documents to authenticated;
grant update (contract_id) on public.documents to authenticated;
