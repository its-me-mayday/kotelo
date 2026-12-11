insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', email,
  extensions.crypt('Kotelo-demo-2026', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'luca@kotelo.local'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'nicole@kotelo.local')
) as demo(id, email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email',
  jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), now(), now()
from auth.users
where email like '%@kotelo.local';

insert into public.families (id, name, created_by)
values ('f0000000-0000-4000-8000-000000000001', 'Famiglia Maggio', 'a0000000-0000-4000-8000-000000000001');

insert into public.family_members (id, family_id, user_id, display_name, birth_date, role)
values
  ('b0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-000000000001', 'Luca', current_date - interval '34 years', 'owner'),
  ('b0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-000000000002', 'Nicole', current_date - interval '33 years', 'owner'),
  ('b0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000001',
   null, 'Edoardo', current_date - interval '7 years', null),
  ('b0000000-0000-4000-8000-000000000004', 'f0000000-0000-4000-8000-000000000001',
   null, 'Ludovica', current_date - interval '4 years', null);

insert into public.guardianships (family_id, guardian_id, ward_id)
select 'f0000000-0000-4000-8000-000000000001', guardian, ward
from (values ('b0000000-0000-4000-8000-000000000001'::uuid), ('b0000000-0000-4000-8000-000000000002'::uuid)) as g(guardian)
cross join (values ('b0000000-0000-4000-8000-000000000003'::uuid), ('b0000000-0000-4000-8000-000000000004'::uuid)) as w(ward);

insert into public.family_relations (family_id, from_id, to_id, kind)
values
  ('f0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000002', 'partner'),
  ('f0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000003', 'parent'),
  ('f0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000004', 'parent'),
  ('f0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002',
   'b0000000-0000-4000-8000-000000000003', 'parent'),
  ('f0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002',
   'b0000000-0000-4000-8000-000000000004', 'parent');

insert into public.documents (
  id, family_id, owner_id, subject_id, title, category, visibility, sensitive, issued_on, expires_on
)
values
  ('d0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000002', null, 'Bolletta luce novembre', 'bill.electricity',
   'family', false, current_date - 20, null),
  ('d0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', null, 'Bollo auto', 'vehicle.tax',
   'family', false, current_date - 340, current_date + 25),
  ('d0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
   'Carta d''identità Luca', 'identity.card', 'personal', true, '2019-05-02', current_date + 150),
  ('d0000000-0000-4000-8000-000000000004', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000003',
   'Libretto vaccinale Edoardo', 'health.vaccination', 'personal', true, null, null),
  ('d0000000-0000-4000-8000-000000000005', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000004',
   'Passaporto Ludovica', 'identity.passport', 'personal', true, current_date - 300, current_date + 70),
  ('d0000000-0000-4000-8000-000000000006', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002',
   'Analisi del sangue Nicole', 'health.lab', 'private', true, current_date - 60, null),
  ('d0000000-0000-4000-8000-000000000007', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', null, 'Contratto mutuo', 'home.mortgage',
   'family', false, '2020-03-15', '2045-03-15'),
  ('d0000000-0000-4000-8000-000000000008', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', null, 'Contratto luce Energia Verde', 'contract.electricity',
   'family', false, '2025-02-01', null),
  ('d0000000-0000-4000-8000-000000000009', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000002', null, 'Contratto gas Gas Nord', 'contract.gas',
   'family', false, '2024-10-01', null),
  ('d0000000-0000-4000-8000-000000000010', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', null, 'Contratto fibra FibraCasa', 'contract.internet',
   'family', false, '2025-06-10', '2027-06-10'),
  ('d0000000-0000-4000-8000-000000000011', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Contratto telefonia Luca', 'contract.mobile',
   'personal', false, '2025-09-01', null),
  ('d0000000-0000-4000-8000-000000000012', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'Abbonamento palestra Nicole', 'contract.gym',
   'personal', false, '2026-09-01', '2027-08-31'),
  ('d0000000-0000-4000-8000-000000000013', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000002', null, 'Avviso TARI 2026 Comune di Milano', 'contract.waste',
   'family', false, '2026-04-15', null),
  ('d0000000-0000-4000-8000-000000000014', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', null, 'Preventivo condominio Via dei Mille 12', 'contract.condominium',
   'family', false, '2026-01-20', null),
  ('d0000000-0000-4000-8000-000000000015', 'f0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Disdetta telefonia Mobilia', 'contract.termination',
   'personal', false, current_date - 10, null);

insert into public.deadlines (family_id, document_id, created_by, title, due_on, recurrence, amount_cents, auto_pay)
values
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002',
   'b0000000-0000-4000-8000-000000000001', 'Pagare il bollo auto', current_date + 25, 'yearly', 18450, false),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003',
   'b0000000-0000-4000-8000-000000000001', 'Rinnovare la carta d''identità', current_date + 150, 'none', null, false),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000005',
   'b0000000-0000-4000-8000-000000000001', 'Rinnovare il passaporto di Ludovica', current_date + 70, 'none', 4290, false),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000007',
   'b0000000-0000-4000-8000-000000000001', 'Rata del mutuo', current_date + 9, 'monthly', 72000, true),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000013',
   'b0000000-0000-4000-8000-000000000002', 'TARI', current_date + 40, 'yearly', 21300, false),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000014',
   'b0000000-0000-4000-8000-000000000001', 'Rata condominio', current_date + 24, 'quarterly', 38000, false),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000008',
   'b0000000-0000-4000-8000-000000000001', 'Bolletta luce', current_date + 18, 'bimonthly', 8735, true),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000009',
   'b0000000-0000-4000-8000-000000000002', 'Bolletta gas', current_date + 32, 'bimonthly', 11240, true),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000010',
   'b0000000-0000-4000-8000-000000000001', 'Canone fibra', current_date + 5, 'monthly', 2990, true),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000011',
   'b0000000-0000-4000-8000-000000000001', 'Canone Mobilia', current_date + 12, 'monthly', 999, false);

insert into public.homes (id, family_id, name, address, is_primary, created_by)
values ('e0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'Casa',
        'Via dei Mille 12, Milano', true, 'b0000000-0000-4000-8000-000000000001');

insert into public.contracts (
  family_id, document_id, home_id, member_id, kind, provider, reference, starts_on, ends_on,
  auto_renew, notice_days, installment_cents, frequency, installments, next_due_on, payment_method, highlights, created_by
)
values
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000008', 'e0000000-0000-4000-8000-000000000001', null,
   'electricity', 'Energia Verde', 'POD IT001E12345678', '2025-02-01', null, true, 30, 8735,
   'bimonthly', null, current_date + 18, 'direct_debit',
   '{"Prezzo fisso dell''energia per 24 mesi","Disdetta con 30 giorni di preavviso","Domiciliazione bancaria"}', 'b0000000-0000-4000-8000-000000000001'),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000009', 'e0000000-0000-4000-8000-000000000001', null,
   'gas', 'Gas Nord', 'PDR 00881234567890', '2024-10-01', null, true, 30, 11240,
   'bimonthly', null, current_date + 32, 'direct_debit',
   '{"Prezzo indicizzato al PSV","Nessuna penale di recesso"}', 'b0000000-0000-4000-8000-000000000002'),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000010', 'e0000000-0000-4000-8000-000000000001', null,
   'internet', 'FibraCasa', 'Cliente 7781203', '2025-06-10', '2027-06-10', true, 30, 2990,
   'monthly', 24, current_date + 5, 'direct_debit',
   '{"Vincolo di 24 mesi","Modem in comodato: va restituito alla disdetta","Penale di 49 euro se si recede prima"}', 'b0000000-0000-4000-8000-000000000001'),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000007', 'e0000000-0000-4000-8000-000000000001', null,
   'mortgage', 'Banca Lombarda', 'Mutuo 55-019922', '2020-03-15', '2045-03-15', false, null, 72000,
   'monthly', 300, current_date + 9, 'direct_debit',
   '{"Tasso fisso 1,9%","300 rate mensili fino a marzo 2045","Estinzione anticipata senza penali"}', 'b0000000-0000-4000-8000-000000000001'),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000011', null, 'b0000000-0000-4000-8000-000000000001',
   'mobile', 'Mobilia', '+39 333 000 0000', '2025-09-01', null, true, 30, 999,
   'monthly', null, current_date + 12, 'card',
   '{"100 GB al mese","Rinnovo automatico mensile"}', 'b0000000-0000-4000-8000-000000000001'),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000012', null, 'b0000000-0000-4000-8000-000000000002',
   'gym', 'FitClub', 'Tessera 4471', '2026-09-01', '2027-08-31', false, null, 3900,
   'monthly', 12, current_date + 21, 'card',
   '{"Abbonamento annuale pagato a rate","Sospensione possibile per 30 giorni"}', 'b0000000-0000-4000-8000-000000000002'),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000013', 'e0000000-0000-4000-8000-000000000001', null,
   'waste', 'Comune di Milano', 'Avviso 2026/118842', '2026-01-01', null, true, null, 21300,
   'yearly', null, current_date + 40, 'postal_slip',
   '{"Avviso annuale TARI per Via dei Mille 12","Pagabile in unica soluzione o in due rate","Si paga con modello F24 o pagoPA"}', 'b0000000-0000-4000-8000-000000000002'),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000014', 'e0000000-0000-4000-8000-000000000001', null,
   'condominium', 'Studio Rossi amministrazioni', 'Condominio Mille 12', '2026-01-01', null, true, null, 38000,
   'quarterly', null, current_date + 24, 'bank_transfer',
   '{"Quote trimestrali per spese ordinarie","Riscaldamento centralizzato compreso","Conguaglio a fine esercizio"}', 'b0000000-0000-4000-8000-000000000001');

update public.contracts
set terminated_on = current_date + 20,
    termination_document_id = 'd0000000-0000-4000-8000-000000000015'
where provider = 'Mobilia';
