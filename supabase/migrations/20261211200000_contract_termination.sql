alter table public.contracts
  add column terminated_on date,
  add column termination_document_id uuid,
  add constraint contracts_termination_document_fkey
    foreign key (termination_document_id, family_id)
    references public.documents (id, family_id) on delete set null (termination_document_id);

grant update (terminated_on, termination_document_id) on public.contracts to authenticated;
