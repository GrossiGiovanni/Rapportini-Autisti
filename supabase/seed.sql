-- =============================================================================
-- Seed - Dati demo Rapportini Autisti EUROSARDA
--
-- Eseguire DOPO le migrations (0001 e 0002), dalla dashboard Supabase
-- (SQL Editor) oppure con `supabase db reset` in locale.
--
-- NOTA: questo file NON crea utenti in auth.users e NON inserisce profili.
-- Gli utenti vanno creati manualmente dalla dashboard Supabase Auth;
-- vedere README.md e supabase/seed_profiles_example.sql.
-- =============================================================================

-- Company demo EUROSARDA (UUID fisso per poterla referenziare nei profili)
insert into public.companies (id, name, vat_number)
values ('11111111-1111-1111-1111-111111111111', 'EUROSARDA', null)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Checklist pre-start (dal rapportino cartaceo)
-- -----------------------------------------------------------------------------
insert into public.checklist_template_items (company_id, code, label, sort_order, active)
values
  ('11111111-1111-1111-1111-111111111111', 'oil_water',       'Livelli olio/acqua',        1, true),
  ('11111111-1111-1111-1111-111111111111', 'fuel_level',      'Livello carburante',        2, true),
  ('11111111-1111-1111-1111-111111111111', 'brakes',          'Freni',                     3, true),
  ('11111111-1111-1111-1111-111111111111', 'lights',          'Luci / stop / frecce',      4, true),
  ('11111111-1111-1111-1111-111111111111', 'tires_condition', 'Condizioni pneumatici',     5, true),
  ('11111111-1111-1111-1111-111111111111', 'tires_pressure',  'Pressione pneumatici',      6, true),
  ('11111111-1111-1111-1111-111111111111', 'mirrors',         'Specchi retrovisori',       7, true),
  ('11111111-1111-1111-1111-111111111111', 'fifth_wheel',     'Attacco ralla',             8, true),
  ('11111111-1111-1111-1111-111111111111', 'documents',       'Presenza documenti',        9, true)
on conflict (company_id, code) do nothing;

-- -----------------------------------------------------------------------------
-- Mezzi demo
-- -----------------------------------------------------------------------------
insert into public.vehicles (company_id, plate, model, current_km, active, notes, vehicle_type)
select '11111111-1111-1111-1111-111111111111', v.plate, v.model, v.current_km, true, v.notes, v.vehicle_type
from (
  values
    ('FA123BC', 'Iveco Stralis',         412500, 'Trattore stradale',        'trattore'),
    ('FB456CD', 'Scania R450',           287300, 'Trattore stradale',        'trattore'),
    ('FC789DE', 'Iveco Daily',            98200, 'Furgone consegne locali',  'motrice'),
    ('XA111AA', 'Krone Profi Liner',       null, 'Semirimorchio centinato',  'semirimorchio'),
    ('XB222BB', 'Schmitz Cargobull SCS',   null, 'Semirimorchio frigo',      'semirimorchio')
) as v(plate, model, current_km, notes, vehicle_type)
where not exists (
  select 1 from public.vehicles
  where company_id = '11111111-1111-1111-1111-111111111111' and plate = v.plate
);
