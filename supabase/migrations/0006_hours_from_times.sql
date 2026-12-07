-- =====================================================================
-- 0006 — Ore ordinarie e straordinarie ricavate dagli orari
-- =====================================================================
-- Regola: le ore lavorate sono la somma delle due fasce (mattino e
-- pomeriggio, pausa pranzo esclusa); fino a 10,5 ore sono ordinarie, il
-- resto è straordinario.
--
-- Il calcolo vive nell'applicazione (lib/reports/hours.ts) e viene scritto
-- su normal_hours / overtime_hours a ogni salvataggio del rapportino.
-- Questo script riallinea i rapportini salvati prima della regola, quando
-- le due colonne erano digitate a mano, così anche le interrogazioni SQL
-- dirette (paghe, statistiche) leggono gli stessi numeri che mostra l'app.
--
-- Non modifica lo schema: è una sola UPDATE, rieseguibile senza effetti
-- collaterali (idempotente).
-- =====================================================================

-- Rapportini con almeno una fascia completa: ricalcolo delle due colonne.
-- mod(diff + 1440, 1440) gestisce il turno che supera la mezzanotte
-- (orario di fine precedente a quello di inizio), come fa l'app.
with calc as (
  select
    r.id,
    (
      case
        when r.morning_start is null or r.morning_end is null then 0
        else mod(
          (extract(epoch from (r.morning_end - r.morning_start)) / 60)::int + 1440,
          1440
        )
      end
      +
      case
        when r.afternoon_start is null or r.afternoon_end is null then 0
        else mod(
          (extract(epoch from (r.afternoon_end - r.afternoon_start)) / 60)::int + 1440,
          1440
        )
      end
    ) as worked_minutes
  from public.daily_reports r
  where (r.morning_start is not null and r.morning_end is not null)
     or (r.afternoon_start is not null and r.afternoon_end is not null)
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

-- Senza nessuna fascia completa non c'è niente da conteggiare: le colonne
-- restano vuote (l'app mostra "—") invece di tenere un valore manuale
-- vecchio che non corrisponde a nessun orario.
update public.daily_reports
set normal_hours = null,
    overtime_hours = null
where (morning_start is null or morning_end is null)
  and (afternoon_start is null or afternoon_end is null)
  and (normal_hours is not null or overtime_hours is not null);
