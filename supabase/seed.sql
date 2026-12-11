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
   'family', false, '2020-03-15', '2045-03-15');

insert into public.deadlines (family_id, document_id, created_by, title, due_on, recurrence, amount_cents)
values
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002',
   'b0000000-0000-4000-8000-000000000001', 'Pagare il bollo auto', current_date + 25, 'yearly', 18450),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003',
   'b0000000-0000-4000-8000-000000000001', 'Rinnovare la carta d''identità', current_date + 150, 'none', null),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000005',
   'b0000000-0000-4000-8000-000000000001', 'Rinnovare il passaporto di Ludovica', current_date + 70, 'none', 4290),
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000007',
   'b0000000-0000-4000-8000-000000000001', 'Rata del mutuo', current_date + 9, 'monthly', 72000),
  ('f0000000-0000-4000-8000-000000000001', null,
   'b0000000-0000-4000-8000-000000000002', 'TARI seconda rata', current_date + 40, 'yearly', 21300);
