-- =============================================================================
-- Migration 0002 - Row Level Security
-- Rapportini Autisti EUROSARDA
--
-- Le funzioni helper sono SECURITY DEFINER per evitare ricorsione RLS
-- (le policy su profiles non possono interrogare profiles con RLS attiva).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Funzioni helper
-- -----------------------------------------------------------------------------

-- Profilo dell'utente autenticato corrente
create or replace function public.current_profile()
returns public.profiles
language sql
stable
security definer
set search_path = public
as $$
  select * from public.profiles where id = auth.uid();
$$;

-- Company dell'utente autenticato corrente
create or replace function public.current_company_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select company_id from public.profiles where id = auth.uid();
$$;

-- Ruolo dell'utente autenticato corrente.
-- Nota: il nome è quotato perché CURRENT_ROLE è una parola riservata SQL.
create or replace function public."current_role"()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- I controlli di ruolo richiedono anche che il profilo sia attivo:
-- un utente disattivato perde immediatamente i privilegi del proprio ruolo.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and active
  );
$$;

create or replace function public.is_office()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'office' and active
  );
$$;

create or replace function public.is_driver()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'driver' and active
  );
$$;

-- -----------------------------------------------------------------------------
-- Abilitazione RLS su tutte le tabelle
-- -----------------------------------------------------------------------------
alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.driver_vehicle_assignments enable row level security;
alter table public.daily_reports enable row level security;
alter table public.report_routes enable row level security;
alter table public.checklist_template_items enable row level security;
alter table public.report_checklist_items enable row level security;
alter table public.report_status_history enable row level security;
alter table public.audit_log enable row level security;

-- -----------------------------------------------------------------------------
-- companies
-- -----------------------------------------------------------------------------
create policy "companies_select_own_company"
  on public.companies for select
  to authenticated
  using (id = public.current_company_id());

create policy "companies_update_admin"
  on public.companies for update
  to authenticated
  using (public.is_admin() and id = public.current_company_id())
  with check (public.is_admin() and id = public.current_company_id());

-- -----------------------------------------------------------------------------
-- profiles
-- Ogni utente vede il proprio profilo; office e admin vedono tutti i profili
-- della propria company. Solo admin crea/modifica profili (nessuna auto-modifica
-- del ruolo da parte di driver/office).
-- -----------------------------------------------------------------------------
create policy "profiles_select_own_or_company_staff"
  on public.profiles for select
  to authenticated
  using (
    id = auth.uid()
    or (
      company_id = public.current_company_id()
      and (public.is_admin() or public.is_office())
    )
  );

create policy "profiles_insert_admin"
  on public.profiles for insert
  to authenticated
  with check (public.is_admin() and company_id = public.current_company_id());

create policy "profiles_update_admin"
  on public.profiles for update
  to authenticated
  using (public.is_admin() and company_id = public.current_company_id())
  with check (public.is_admin() and company_id = public.current_company_id());

create policy "profiles_delete_admin"
  on public.profiles for delete
  to authenticated
  using (public.is_admin() and company_id = public.current_company_id());

-- -----------------------------------------------------------------------------
-- vehicles
-- Tutti gli utenti della company vedono i mezzi (i driver devono poterli
-- selezionare); solo admin li gestisce.
-- -----------------------------------------------------------------------------
create policy "vehicles_select_company"
  on public.vehicles for select
  to authenticated
  using (company_id = public.current_company_id());

create policy "vehicles_insert_admin"
  on public.vehicles for insert
  to authenticated
  with check (public.is_admin() and company_id = public.current_company_id());

create policy "vehicles_update_admin"
  on public.vehicles for update
  to authenticated
  using (public.is_admin() and company_id = public.current_company_id())
  with check (public.is_admin() and company_id = public.current_company_id());

create policy "vehicles_delete_admin"
  on public.vehicles for delete
  to authenticated
  using (public.is_admin() and company_id = public.current_company_id());

-- -----------------------------------------------------------------------------
-- driver_vehicle_assignments
-- -----------------------------------------------------------------------------
create policy "dva_select_company"
  on public.driver_vehicle_assignments for select
  to authenticated
  using (company_id = public.current_company_id());

create policy "dva_all_admin"
  on public.driver_vehicle_assignments for all
  to authenticated
  using (public.is_admin() and company_id = public.current_company_id())
  with check (public.is_admin() and company_id = public.current_company_id());

-- -----------------------------------------------------------------------------
-- daily_reports
-- -----------------------------------------------------------------------------

-- Il driver vede solo i propri rapportini; office e admin vedono tutti quelli
-- della propria company.
create policy "daily_reports_select"
  on public.daily_reports for select
  to authenticated
  using (
    driver_id = auth.uid()
    or (
      company_id = public.current_company_id()
      and (public.is_office() or public.is_admin())
    )
  );

-- Il driver (attivo) crea rapportini solo a proprio nome, nella propria
-- company, solo in stato draft/submitted e solo con mezzi attivi della company.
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
    )
  );

-- Il driver modifica solo i propri rapportini in stato draft o rejected.
-- Può portarli in draft o submitted (mai auto-approvarli).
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
    )
  );

-- Office e admin possono aggiornare (approvare/respingere, note ufficio)
-- i rapportini della propria company.
create policy "daily_reports_update_office_admin"
  on public.daily_reports for update
  to authenticated
  using (
    (public.is_office() or public.is_admin())
    and company_id = public.current_company_id()
  )
  with check (
    (public.is_office() or public.is_admin())
    and company_id = public.current_company_id()
  );

-- Il driver può eliminare solo le proprie bozze; l'admin i rapportini della company.
create policy "daily_reports_delete"
  on public.daily_reports for delete
  to authenticated
  using (
    (driver_id = auth.uid() and status = 'draft')
    or (public.is_admin() and company_id = public.current_company_id())
  );

-- -----------------------------------------------------------------------------
-- report_routes
-- La visibilità è derivata dal rapportino padre: la sottoquery su daily_reports
-- è a sua volta soggetta alle policy RLS di daily_reports.
-- -----------------------------------------------------------------------------
create policy "report_routes_select"
  on public.report_routes for select
  to authenticated
  using (
    exists (select 1 from public.daily_reports r where r.id = report_id)
  );

create policy "report_routes_write_driver"
  on public.report_routes for all
  to authenticated
  using (
    exists (
      select 1 from public.daily_reports r
      where r.id = report_id
        and r.driver_id = auth.uid()
        and r.status in ('draft', 'rejected')
    )
  )
  with check (
    company_id = public.current_company_id()
    and exists (
      select 1 from public.daily_reports r
      where r.id = report_id
        and r.driver_id = auth.uid()
        and r.status in ('draft', 'rejected')
    )
  );

create policy "report_routes_write_admin"
  on public.report_routes for all
  to authenticated
  using (public.is_admin() and company_id = public.current_company_id())
  with check (public.is_admin() and company_id = public.current_company_id());

-- -----------------------------------------------------------------------------
-- checklist_template_items
-- -----------------------------------------------------------------------------
create policy "checklist_templates_select_company"
  on public.checklist_template_items for select
  to authenticated
  using (company_id = public.current_company_id());

create policy "checklist_templates_write_admin"
  on public.checklist_template_items for all
  to authenticated
  using (public.is_admin() and company_id = public.current_company_id())
  with check (public.is_admin() and company_id = public.current_company_id());

-- -----------------------------------------------------------------------------
-- report_checklist_items
-- -----------------------------------------------------------------------------
create policy "report_checklist_select"
  on public.report_checklist_items for select
  to authenticated
  using (
    exists (select 1 from public.daily_reports r where r.id = report_id)
  );

create policy "report_checklist_write_driver"
  on public.report_checklist_items for all
  to authenticated
  using (
    exists (
      select 1 from public.daily_reports r
      where r.id = report_id
        and r.driver_id = auth.uid()
        and r.status in ('draft', 'rejected')
    )
  )
  with check (
    exists (
      select 1 from public.daily_reports r
      where r.id = report_id
        and r.driver_id = auth.uid()
        and r.status in ('draft', 'rejected')
    )
  );

create policy "report_checklist_write_admin"
  on public.report_checklist_items for all
  to authenticated
  using (
    public.is_admin()
    and exists (
      select 1 from public.daily_reports r
      where r.id = report_id and r.company_id = public.current_company_id()
    )
  )
  with check (
    public.is_admin()
    and exists (
      select 1 from public.daily_reports r
      where r.id = report_id and r.company_id = public.current_company_id()
    )
  );

-- -----------------------------------------------------------------------------
-- report_status_history
-- Sola lettura per chi vede il rapportino padre. Le scritture avvengono solo
-- tramite il trigger SECURITY DEFINER (nessuna policy di insert).
-- -----------------------------------------------------------------------------
create policy "report_status_history_select"
  on public.report_status_history for select
  to authenticated
  using (
    exists (select 1 from public.daily_reports r where r.id = report_id)
  );

-- -----------------------------------------------------------------------------
-- audit_log
-- Sola lettura per admin della company. Le scritture avvengono solo lato
-- server con la service role key (bypassa RLS).
-- -----------------------------------------------------------------------------
create policy "audit_log_select_admin"
  on public.audit_log for select
  to authenticated
  using (public.is_admin() and company_id = public.current_company_id());
