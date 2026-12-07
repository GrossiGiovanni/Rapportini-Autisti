-- =====================================================================
-- 0007 — Giornata continuativa: ricalcolo ore ordinarie e straordinarie
-- =====================================================================
-- Corregge la regola introdotta con 0006. Gli autisti compilano spesso
-- soltanto inizio e fine della giornata, lasciando vuoti i due orari
-- centrali (fine mattino / inizio pomeriggio) perché non hanno fatto
-- pausa: con il calcolo precedente — somma delle due fasce — quelle
-- giornate risultavano senza ore.
--
-- Regola corretta, identica a lib/reports/hours.ts:
--   ore lavorate = dal primo orario indicato all'ultimo, meno la pausa,
--   e la pausa si scala solo se la giornata ha tutti e quattro gli orari.
--   Fino a 10,5 h ordinarie, il resto straordinario.
--
-- Non modifica lo schema: una sola UPDATE, rieseguibile (idempotente).
-- =====================================================================

with calc as (
  select
    r.id,
    greatest(
      -- durata della giornata: dal primo orario indicato all'ultimo
      mod(
        (
          extract(
            epoch from (
              coalesce(r.afternoon_end, r.morning_end)
              - coalesce(r.morning_start, r.afternoon_start)
            )
          ) / 60
        )::int + 1440,
        1440
      )
      -- pausa, solo se la giornata è compilata per intero
      - case
          when r.morning_start is not null
           and r.morning_end is not null
           and r.afternoon_start is not null
           and r.afternoon_end is not null
          then mod(
            (extract(epoch from (r.afternoon_start - r.morning_end)) / 60)::int + 1440,
            1440
          )
          else 0
        end,
      0
    ) as worked_minutes
  from public.daily_reports r
  where coalesce(r.morning_start, r.afternoon_start) is not null
    and coalesce(r.afternoon_end, r.morning_end) is not null
    -- con i soli due orari centrali non si conosce la giornata
    and (r.morning_start is not null or r.afternoon_end is not null)
)
update public.daily_reports d
set
  normal_hours = round(least(c.worked_minutes, 630)::numeric / 60, 2),
  overtime_hours = round(greatest(c.worked_minutes - 630, 0)::numeric / 60, 2)
from calc c
where d.id = c.id
  and (
    d.normal_hours is distinct from round(least(c.worked_minutes, 630)::numeric / 60, 2)
    or d.overtime_hours is distinct from round(greatest(c.worked_minutes - 630, 0)::numeric / 60, 2)
  );

-- Rapportini senza inizio o senza fine giornata: niente da conteggiare.
update public.daily_reports
set normal_hours = null,
    overtime_hours = null
where (
    coalesce(morning_start, afternoon_start) is null
    or coalesce(afternoon_end, morning_end) is null
    or (morning_start is null and afternoon_end is null)
  )
  and (normal_hours is not null or overtime_hours is not null);

-- Controllo: elenca le ore ricalcolate, dalla più recente.
-- select report_date, morning_start, morning_end, afternoon_start,
--        afternoon_end, normal_hours, overtime_hours
-- from public.daily_reports order by report_date desc;
