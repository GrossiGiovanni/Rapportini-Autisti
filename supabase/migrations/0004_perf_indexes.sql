-- =============================================================================
-- Migration 0004 - Indici per le query della dashboard
--
-- La dashboard ufficio cerca le ultime voci checklist "Non OK" ordinate per
-- data: indice parziale dedicato. Le altre query dell'app sono già coperte
-- dagli indici delle migration precedenti.
-- =============================================================================

create index if not exists report_checklist_items_not_ok_idx
  on public.report_checklist_items (created_at desc)
  where status = 'not_ok';
