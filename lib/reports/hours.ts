/**
 * Calcolo delle ore lavorate dagli orari del rapportino.
 *
 * Le ore totali sono derivate: non vengono salvate su una colonna, si
 * ricavano sempre dagli orari di inizio/fine mattino e pomeriggio. Così il
 * dato è uno solo (gli orari) e lo stesso calcolo vale nel wizard mentre
 * l'autista digita, nel dettaglio, negli elenchi e nell'export.
 *
 * La pausa tra mattino e pomeriggio non è tempo lavorato e viene scalata,
 * ma solo quando l'autista l'ha indicata: se segna soltanto inizio e fine
 * della giornata, la giornata è continuativa e si conta per intero.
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
 * Differenza in minuti tra due orari. Se il secondo precede il primo si
 * assume che si superi la mezzanotte (guida notturna).
 */
function diffMinutes(from: number, to: number): number {
  const diff = to - from;
  return diff >= 0 ? diff : diff + MINUTES_IN_DAY;
}

/**
 * Minuti di pausa, cioè il buco tra fine mattino e inizio pomeriggio.
 * Si scala solo se la giornata è compilata per intero: con i due orari
 * centrali vuoti non c'è nessuna pausa dichiarata da togliere.
 */
function breakMinutes(times: Partial<WorkTimes>): number {
  const dayStart = toMinutes(times.morning_start);
  const breakStart = toMinutes(times.morning_end);
  const breakEnd = toMinutes(times.afternoon_start);
  const dayEnd = toMinutes(times.afternoon_end);

  if (
    dayStart === null ||
    breakStart === null ||
    breakEnd === null ||
    dayEnd === null
  ) {
    return 0;
  }

  return diffMinutes(breakStart, breakEnd);
}

/**
 * Minuti lavorati nella giornata: dal primo orario indicato all'ultimo,
 * meno la pausa quando è dichiarata.
 *
 * Gli autisti spesso segnano solo inizio e fine della giornata, lasciando
 * vuoti i due orari della pausa: in quel caso la giornata è continuativa e
 * va contata tutta, non scartata. Con tutti e quattro gli orari il conto
 * coincide con la somma delle due fasce.
 *
 * null se manca un estremo della giornata (l'interfaccia mostra "—"),
 * perché senza inizio o senza fine non c'è niente da contare.
 */
export function workedMinutes(times: Partial<WorkTimes>): number | null {
  // Inizio: il mattino se c'è, altrimenti il pomeriggio (turno iniziato dopo
  // pranzo). Fine: il pomeriggio se c'è, altrimenti il mattino (giornata
  // chiusa prima di pranzo).
  const dayStart = toMinutes(times.morning_start);
  const dayEnd = toMinutes(times.afternoon_end);
  const start = dayStart ?? toMinutes(times.afternoon_start);
  const end = dayEnd ?? toMinutes(times.morning_end);
  if (start === null || end === null) return null;

  // Compilati solo i due orari centrali (fine mattino e inizio pomeriggio):
  // sono gli estremi della pausa, non della giornata, quindi non c'è niente
  // da contare.
  if (dayStart === null && dayEnd === null) return null;

  // Orari incoerenti (pausa più lunga della giornata) non possono produrre
  // un totale negativo.
  return Math.max(0, diffMinutes(start, end) - breakMinutes(times));
}

/** Minuti → ore decimali arrotondate a due cifre (es. 630 → 10.5). */
function toHours(minutes: number): number {
  return Math.round((minutes / 60) * 100) / 100;
}

/** Ore lavorate in decimale (es. 7.5), arrotondate a due decimali. */
export function workedHours(times: Partial<WorkTimes>): number | null {
  const minutes = workedMinutes(times);
  if (minutes === null) return null;
  return toHours(minutes);
}

/**
 * Soglia oltre la quale le ore diventano straordinario. Si applica alle ore
 * effettivamente lavorate, quindi con la pausa pranzo già scalata.
 */
export const ORDINARY_HOURS_LIMIT = 10.5;

const ORDINARY_MINUTES_LIMIT = ORDINARY_HOURS_LIMIT * 60;

export interface HoursSplit {
  /** Ore lavorate totali. */
  worked: number;
  /** Ore ordinarie: fino alla soglia. */
  normal: number;
  /** Ore straordinarie: quanto eccede la soglia. */
  overtime: number;
}

/**
 * Ripartizione ordinario/straordinario delle ore lavorate.
 * null se non c'è nessuna fascia completa da cui calcolare.
 */
export function hoursSplit(times: Partial<WorkTimes>): HoursSplit | null {
  const minutes = workedMinutes(times);
  if (minutes === null) return null;

  const normal = Math.min(minutes, ORDINARY_MINUTES_LIMIT);
  const overtime = Math.max(0, minutes - ORDINARY_MINUTES_LIMIT);

  return {
    worked: toHours(minutes),
    normal: toHours(normal),
    overtime: toHours(overtime),
  };
}

/** Ore ordinarie in decimale, o null se non calcolabili. */
export function normalHours(times: Partial<WorkTimes>): number | null {
  return hoursSplit(times)?.normal ?? null;
}

/** Ore straordinarie in decimale, o null se non calcolabili. */
export function overtimeHours(times: Partial<WorkTimes>): number | null {
  return hoursSplit(times)?.overtime ?? null;
}

/** Ore decimali in formato leggibile: "7h 30m", "8h", "—". */
export function formatHours(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  const minutes = Math.round(value * 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${String(rest).padStart(2, "0")}m`;
}

/** Ore lavorate in formato leggibile: "7h 30m", "8h", "—". */
export function formatWorkedHours(times: Partial<WorkTimes>): string {
  return formatHours(workedHours(times));
}
