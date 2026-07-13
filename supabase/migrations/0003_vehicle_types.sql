-- =============================================================================
-- Migration 0003 - Tipologie mezzo e semirimorchi per tratta
--
-- - vehicles.vehicle_type: trattore | semirimorchio | motrice
--   (default 'trattore' per compatibilità con i mezzi esistenti)
-- - report_routes.trailer_id: semirimorchio usato nella singola tratta
-- - trigger di integrità: il mezzo principale assegnato a un autista deve
--   essere trattore o motrice; il trailer di una tratta deve essere un
--   semirimorchio
-- - aggiornamento policy RLS: il driver crea rapportini solo con mezzi
--   trattore/motrice
-- =============================================================================

alter table public.vehicles
  add column if not exists vehicle_type text not null default 'trattore'
  check (vehicle_type in ('trattore', 'semirimorchio', 'motrice'));

alter table public.report_routes
  add column if not exists trailer_id uuid references public.vehicles(id);

create index if not exists vehicles_vehicle_type_idx
  on public.vehicles (vehicle_type);
create index if not exists report_routes_trailer_id_idx
  on public.report_routes (trailer_id);
-- Ricerca rapida dell'assegnazione corrente (valid_to null)
create index if not exists dva_current_idx
  on public.driver_vehicle_assignments (driver_id)
  where valid_to is null;

-- -----------------------------------------------------------------------------
-- Trigger: il mezzo principale di un'assegnazione deve essere trattore/motrice
-- -----------------------------------------------------------------------------
create or replace function public.check_main_vehicle_type()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.vehicle_id is not null and not exists (
    select 1 from public.vehicles v
    where v.id = new.vehicle_id
      and v.vehicle_type in ('trattore', 'motrice')
  ) then
    raise exception 'Il mezzo principale deve essere un trattore o una motrice';
  end if;
  return new;
end;
$$;

drop trigger if exists dva_check_main_vehicle_type on public.driver_vehicle_assignments;
create trigger dva_check_main_vehicle_type
  before insert or update on public.driver_vehicle_assignments
  for each row
  execute function public.check_main_vehicle_type();

-- -----------------------------------------------------------------------------
-- Trigger: il trailer di una tratta deve essere un semirimorchio attivo
-- -----------------------------------------------------------------------------
create or replace function public.check_route_trailer_type()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.trailer_id is not null and not exists (
    select 1 from public.vehicles v
    where v.id = new.trailer_id
      and v.vehicle_type = 'semirimorchio'
  ) then
    raise exception 'La tratta può indicare solo un semirimorchio come rimorchio';
  end if;
  return new;
end;
$$;

drop trigger if exists report_routes_check_trailer_type on public.report_routes;
create trigger report_routes_check_trailer_type
  before insert or update on public.report_routes
  for each row
  execute function public.check_route_trailer_type();

-- -----------------------------------------------------------------------------
-- RLS: il driver crea/aggiorna rapportini solo con mezzi trattore o motrice
-- (i rapportini esistenti non sono toccati: cambia solo il with check)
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
    and exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id
        and v.company_id = public.current_company_id()
        and v.active
        and v.vehicle_type in ('trattore', 'motrice')
    )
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
    and exists (
      select 1 from public.vehicles v
      where v.id = vehicle_id
        and v.company_id = public.current_company_id()
        and v.active
        and v.vehicle_type in ('trattore', 'motrice')
    )
  );
