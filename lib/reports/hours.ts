/**
 * Calcolo delle ore lavorate dagli orari del rapportino.
 *
 * Le ore totali sono derivate: non vengono salvate su una colonna, si
 * ricavano sempre dagli orari di inizio/fine mattino e pomeriggio. Così il
 * dato è uno solo (gli orari) e lo stesso calcolo vale nel wizard mentre
 * l'autista digita, nel dettaglio, negli elenchi e nell'export.
 *
 * La pausa tra mattino e pomeriggio non è tempo lavorato: le due fasce
 * vengono sommate separatamente.
 */

export interface WorkTimes {
  morning_start: string | null;
  morning_end: string | null;
  afternoon_start: string | null;
  afternoon_end: string | null;
}

const MINUTES_IN_DAY = 24 * 60;

/** "HH:MM" o "HH:MM:SS" → minuti dalla mezzanotte; null se non valido. */
function toMinutes(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/**
 * Minuti lavorati in una fascia. Se l'orario di fine precede quello di
 * inizio si assume un turno che supera la mezzanotte (guida notturna).
 */
function rangeMinutes(
  start: string | null | undefined,
  end: string | null | undefined
): number {
  const from = toMinutes(start);
  const to = toMinutes(end);
  if (from === null || to === null) return 0;
  const diff = to - from;
  return diff >= 0 ? diff : diff + MINUTES_IN_DAY;
}

/** Fascia utilizzabile solo se ha entrambi gli orari. */
function hasRange(
  start: string | null | undefined,
  end: string | null | undefined
): boolean {
  return toMinutes(start) !== null && toMinutes(end) !== null;
}

/**
 * Minuti lavorati nella giornata, oppure null se non c'è nessuna fascia
 * completa (così l'interfaccia mostra "—" invece di uno zero fuorviante).
 */
export function workedMinutes(times: Partial<WorkTimes>): number | null {
  const morning = hasRange(times.morning_start, times.morning_end);
  const afternoon = hasRange(times.afternoon_start, times.afternoon_end);
  if (!morning && !afternoon) return null;

  return (
    rangeMinutes(times.morning_start, times.morning_end) +
    rangeMinutes(times.afternoon_start, times.afternoon_end)
  );
}

/** Ore lavorate in decimale (es. 7.5), arrotondate a due decimali. */
export function workedHours(times: Partial<WorkTimes>): number | null {
  const minutes = workedMinutes(times);
  if (minutes === null) return null;
  return Math.round((minutes / 60) * 100) / 100;
}

/** Ore lavorate in formato leggibile: "7h 30m", "8h", "—". */
export function formatWorkedHours(times: Partial<WorkTimes>): string {
  const minutes = workedMinutes(times);
  if (minutes === null) return "—";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${String(rest).padStart(2, "0")}m`;
}
