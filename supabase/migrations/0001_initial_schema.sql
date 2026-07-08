-- =============================================================================
-- Migration 0001 - Schema iniziale
-- Rapportini Autisti EUROSARDA
-- =============================================================================

-- -----------------------------------------------------------------------------
-- companies
-- -----------------------------------------------------------------------------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  vat_number text,
  created_at timestamptz default now()
);

-- -----------------------------------------------------------------------------
-- profiles (collegata a auth.users)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid references public.companies(id),
  full_name text not null,
  role text not null check (role in ('driver', 'office', 'admin')),
  phone text,
  active boolean default true,
  created_at timestamptz default now()
);

create index profiles_company_id_idx on public.profiles (company_id);

-- -----------------------------------------------------------------------------
-- vehicles
-- -----------------------------------------------------------------------------
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id),
  plate text not null,
  model text,
  current_km integer,
  active boolean default true,
  notes text,
  created_at timestamptz default now()
);

create index vehicles_company_id_idx on public.vehicles (company_id);

-- -----------------------------------------------------------------------------
-- driver_vehicle_assignments
-- -----------------------------------------------------------------------------
create table public.driver_vehicle_assignments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id),
  driver_id uuid references public.profiles(id),
  vehicle_id uuid references public.vehicles(id),
  valid_from date,
  valid_to date,
  created_at timestamptz default now()
);

create index dva_company_id_idx on public.driver_vehicle_assignments (company_id);
create index dva_driver_id_idx on public.driver_vehicle_assignments (driver_id);

-- -----------------------------------------------------------------------------
-- daily_reports
-- -----------------------------------------------------------------------------
create table public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id),
  driver_id uuid references public.profiles(id),
  vehicle_id uuid references public.vehicles(id),
  report_date date not null,
  morning_start time,
  morning_end time,
  afternoon_start time,
  afternoon_end time,
  start_km integer not null,
  end_km integer,
  total_km integer generated always as (end_km - start_km) stored,
  normal_hours numeric,
  overtime_hours numeric,
  transfer_flag boolean default false,
  transfer_location text,
  driver_notes text,
  office_notes text,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'approved', 'rejected')),
  submitted_at timestamptz,
  approved_at timestamptz,
  approved_by uuid references public.profiles(id),
  rejection_reason text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  -- I km di arrivo, se presenti, devono essere maggiori dei km di partenza
  constraint daily_reports_km_check check (end_km is null or end_km > start_km)
);

create index daily_reports_company_date_idx on public.daily_reports (company_id, report_date desc);
create index daily_reports_driver_id_idx on public.daily_reports (driver_id);
create index daily_reports_status_idx on public.daily_reports (status);
create index daily_reports_vehicle_id_idx on public.daily_reports (vehicle_id);

-- -----------------------------------------------------------------------------
-- report_routes (tratte del viaggio)
-- -----------------------------------------------------------------------------
create table public.report_routes (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references public.daily_reports(id) on delete cascade,
  company_id uuid references public.companies(id),
  route_order integer not null,
  departure_place text not null,
  arrival_place text not null,
  customer text,
  job_reference text,
  notes text,
  created_at timestamptz default now()
);

create index report_routes_report_id_idx on public.report_routes (report_id);

-- -----------------------------------------------------------------------------
-- checklist_template_items (voci checklist pre-start configurabili per azienda)
-- -----------------------------------------------------------------------------
create table public.checklist_template_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id),
  code text not null,
  label text not null,
  sort_order integer not null,
  active boolean default true,
  created_at timestamptz default now(),
  constraint checklist_template_items_company_code_key unique (company_id, code)
);

create index checklist_template_items_company_id_idx on public.checklist_template_items (company_id);

-- -----------------------------------------------------------------------------
-- report_checklist_items (risposte checklist per singolo rapportino)
-- -----------------------------------------------------------------------------
create table public.report_checklist_items (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references public.daily_reports(id) on delete cascade,
  checklist_item_id uuid references public.checklist_template_items(id),
  status text not null check (status in ('ok', 'not_ok', 'na')),
  note text,
  created_at timestamptz default now(),
  constraint report_checklist_items_report_item_key unique (report_id, checklist_item_id)
);

create index report_checklist_items_report_id_idx on public.report_checklist_items (report_id);

-- -----------------------------------------------------------------------------
-- report_status_history (storico cambi di stato)
-- -----------------------------------------------------------------------------
create table public.report_status_history (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id),
  report_id uuid references public.daily_reports(id) on delete cascade,
  old_status text,
  new_status text,
  actor_id uuid references public.profiles(id),
  note text,
  created_at timestamptz default now()
);

create index report_status_history_report_id_idx on public.report_status_history (report_id);

-- -----------------------------------------------------------------------------
-- audit_log
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id),
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  actor_id uuid references public.profiles(id),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz default now()
);

create index audit_log_company_id_idx on public.audit_log (company_id);
create index audit_log_entity_idx on public.audit_log (entity_type, entity_id);

-- =============================================================================
-- Trigger: aggiornamento automatico di updated_at su daily_reports
-- =============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger daily_reports_set_updated_at
  before update on public.daily_reports
  for each row
  execute function public.set_updated_at();

-- =============================================================================
-- Trigger: registrazione automatica dei cambi di stato in report_status_history
-- SECURITY DEFINER: la scrittura dello storico non dipende dalle policy RLS
-- dell'utente che effettua il cambio di stato.
-- =============================================================================
create or replace function public.log_report_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.report_status_history (company_id, report_id, old_status, new_status, actor_id, note)
    values (new.company_id, new.id, null, new.status, auth.uid(), null);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.report_status_history (company_id, report_id, old_status, new_status, actor_id, note)
    values (new.company_id, new.id, old.status, new.status, auth.uid(),
            case when new.status = 'rejected' then new.rejection_reason else null end);
  end if;
  return new;
end;
$$;

create trigger daily_reports_log_status_change
  after insert or update on public.daily_reports
  for each row
  execute function public.log_report_status_change();
