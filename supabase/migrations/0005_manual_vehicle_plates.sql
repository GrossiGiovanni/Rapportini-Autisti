-- =============================================================================
-- Migration 0005 - Mezzo e semirimorchio a testo libero
--
-- L'autista digita manualmente la targa del proprio mezzo e quella del
-- semirimorchio agganciato, senza sceglierli da un elenco.
--
-- - daily_reports.vehicle_plate: targa mezzo digitata (fonte di verità)
-- - report_routes.trailer_plate: targa semirimorchio digitata per tratta
-- - vehicle_id / trailer_id restano come collegamento FACOLTATIVO
--   all'anagrafica: vengono valorizzati automaticamente quando la targa
--   digitata corrisponde a un mezzo registrato, così filtri e statistiche
--   continuano a funzionare. I rapportini esistenti non cambiano.
-- - RLS: il mezzo non deve più esistere in anagrafica, ma la targa digitata
--   resta obbligatoria (il controllo di integrità si sposta, non sparisce).
-- =============================================================================

alter table public.daily_reports
  add column if not exists vehicle_plate text;

alter table public.report_routes
  add column if not exists trailer_plate text;

-- -----------------------------------------------------------------------------
-- Backfill: i rapportini già inseriti ereditano la targa dall'anagrafica,
-- così l'elenco, il dettaglio, i filtri e l'export restano coerenti.
-- -----------------------------------------------------------------------------
update public.daily_reports r
set vehicle_plate = v.plate
from public.vehicles v
where v.id = r.vehicle_id
  and r.vehicle_plate is null;

update public.report_routes rr
set trailer_plate = v.plate
from public.vehicles v
where v.id = rr.trailer_id
  and rr.trailer_plate is null;

-- Filtro per targa nell'area ufficio/admin
create index if not exists daily_reports_vehicle_plate_idx
  on public.daily_reports (company_id, vehicle_plate);

-- -----------------------------------------------------------------------------
-- RLS: il driver non è più vincolato all'anagrafica mezzi, ma deve comunque
-- indicare una targa non vuota. Restano invariati i controlli di proprietà
-- (driver_id), azienda (company_id) e stato del rapportino.
-- -----------------------------------------------------------------------------
drop policy if exists "daily_reports_insert_driver" on public.daily_reports;
create policy "daily_reports_insert_driver"
  on public.daily_reports for insert
  to authenticated
  with check (
    public.is_driver()
    and driver_id = auth.uid()
    and company_id = public.current_company_id()
    and status in ('draft', 'submitted')
    and coalesce(btrim(vehicle_plate), '') <> ''
  );

drop policy if exists "daily_reports_update_driver" on public.daily_reports;
create policy "daily_reports_update_driver"
  on public.daily_reports for update
  to authenticated
  using (
    public.is_driver()
    and driver_id = auth.uid()
    and status in ('draft', 'rejected')
  )
  with check (
    driver_id = auth.uid()
    and company_id = public.current_company_id()
    and status in ('draft', 'submitted')
    and coalesce(btrim(vehicle_plate), '') <> ''
  );
