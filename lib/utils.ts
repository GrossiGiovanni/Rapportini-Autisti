/** Concatena classi CSS ignorando i valori falsy. */
export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/** Formatta una data ISO (YYYY-MM-DD) in formato italiano. */
export function formatDate(date: string | null | undefined) {
  if (!date) return "—";
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Formatta un timestamp in data+ora italiana. */
export function formatDateTime(timestamp: string | null | undefined) {
  if (!timestamp) return "—";
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return timestamp;
  return d.toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Riduce un orario Postgres (HH:MM:SS) a HH:MM. */
export function formatTime(time: string | null | undefined) {
  if (!time) return "—";
  return time.slice(0, 5);
}

/** Data odierna in formato YYYY-MM-DD (fuso locale). */
export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Formatta un numero (ore, km) con eventuale valore nullo. */
export function formatNumber(value: number | null | undefined, suffix = "") {
  if (value === null || value === undefined) return "—";
  return `${value.toLocaleString("it-IT")}${suffix}`;
}

import type { VehicleType } from "@/types/database.types";

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  trattore: "Trattore",
  semirimorchio: "Semirimorchio",
  motrice: "Motrice",
};

/** Tipologie ammesse come mezzo principale di un autista. */
export const MAIN_VEHICLE_TYPES: VehicleType[] = ["trattore", "motrice"];
