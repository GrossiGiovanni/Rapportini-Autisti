"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/reports/actions";

const VEHICLE_TYPES = ["trattore", "semirimorchio", "motrice"] as const;

const vehicleSchema = z.object({
  id: z.string().uuid().optional(),
  plate: z.string().trim().min(1, "Targa obbligatoria"),
  vehicle_type: z.enum(VEHICLE_TYPES).default("trattore"),
  model: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : null)),
  current_km: z
    .union([z.coerce.number().int().min(0), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === undefined || v === null ? null : v)),
  active: z.boolean().default(true),
  notes: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : null)),
});

const profileSchema = z.object({
  id: z.string().uuid("UUID utente non valido"),
  full_name: z.string().trim().min(1, "Nome obbligatorio"),
  role: z.enum(["driver", "office", "admin"]),
  phone: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : null)),
});

async function requireAdminProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, profile: null };

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin" || !profile.active) {
    return { supabase, profile: null };
  }
  return { supabase, profile };
}

/** Crea o aggiorna un mezzo (solo admin, RLS enforced). */
export async function saveVehicle(input: unknown): Promise<ActionResult> {
  const parsed = vehicleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.errors[0]?.message ?? "Dati mezzo non validi",
    };
  }

  const { supabase, profile } = await requireAdminProfile();
  if (!profile) return { ok: false, error: "Operazione non autorizzata" };

  const { id, ...fields } = parsed.data;

  if (id) {
    const { error } = await supabase
      .from("vehicles")
      .update(fields)
      .eq("id", id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase
      .from("vehicles")
      .insert({ ...fields, company_id: profile.company_id });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath("/admin/mezzi");
  return { ok: true };
}

/** Cambia la tipologia di un mezzo (classificazione). */
export async function setVehicleType(
  vehicleId: string,
  vehicleType: "trattore" | "semirimorchio" | "motrice"
): Promise<ActionResult> {
  if (!VEHICLE_TYPES.includes(vehicleType)) {
    return { ok: false, error: "Tipologia mezzo non valida" };
  }

  const { supabase, profile } = await requireAdminProfile();
  if (!profile) return { ok: false, error: "Operazione non autorizzata" };

  const { error } = await supabase
    .from("vehicles")
    .update({ vehicle_type: vehicleType })
    .eq("id", vehicleId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/mezzi");
  revalidatePath("/admin/autisti");
  return { ok: true };
}

/**
 * Assegna (o rimuove, con vehicleId null) il mezzo principale di un autista.
 * Chiude l'assegnazione corrente e ne apre una nuova, mantenendo lo storico
 * in driver_vehicle_assignments.
 */
export async function assignMainVehicle(
  driverId: string,
  vehicleId: string | null
): Promise<ActionResult> {
  const { supabase, profile } = await requireAdminProfile();
  if (!profile) return { ok: false, error: "Operazione non autorizzata" };

  if (vehicleId) {
    const { data: vehicle } = await supabase
      .from("vehicles")
      .select("id, active, vehicle_type")
      .eq("id", vehicleId)
      .maybeSingle();
    if (!vehicle) return { ok: false, error: "Mezzo non trovato" };
    if (!vehicle.active) {
      return { ok: false, error: "Il mezzo selezionato non è attivo" };
    }
    if (vehicle.vehicle_type === "semirimorchio") {
      return {
        ok: false,
        error: "Il mezzo principale deve essere un trattore o una motrice",
      };
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  // Chiude l'assegnazione corrente (se presente)
  const { error: closeError } = await supabase
    .from("driver_vehicle_assignments")
    .update({ valid_to: today })
    .eq("driver_id", driverId)
    .is("valid_to", null);
  if (closeError) return { ok: false, error: closeError.message };

  if (vehicleId) {
    const { error: insertError } = await supabase
      .from("driver_vehicle_assignments")
      .insert({
        company_id: profile.company_id,
        driver_id: driverId,
        vehicle_id: vehicleId,
        valid_from: today,
        valid_to: null,
      });
    if (insertError) return { ok: false, error: insertError.message };
  }

  revalidatePath("/admin/autisti");
  return { ok: true };
}

/** Attiva/disattiva un mezzo. */
export async function setVehicleActive(
  vehicleId: string,
  active: boolean
): Promise<ActionResult> {
  const { supabase, profile } = await requireAdminProfile();
  if (!profile) return { ok: false, error: "Operazione non autorizzata" };

  const { error } = await supabase
    .from("vehicles")
    .update({ active })
    .eq("id", vehicleId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/mezzi");
  return { ok: true };
}

/**
 * Collega un utente Supabase Auth (già creato dalla dashboard) alla tabella
 * profiles della company dell'admin corrente.
 */
export async function addProfile(input: unknown): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.errors[0]?.message ?? "Dati profilo non validi",
    };
  }

  const { supabase, profile } = await requireAdminProfile();
  if (!profile) return { ok: false, error: "Operazione non autorizzata" };

  const { error } = await supabase.from("profiles").insert({
    ...parsed.data,
    company_id: profile.company_id,
    active: true,
  });
  if (error) {
    return {
      ok: false,
      error: `Errore creazione profilo: ${error.message}. Verificare che l'utente esista in Supabase Auth e non abbia già un profilo.`,
    };
  }

  revalidatePath("/admin/autisti");
  return { ok: true };
}

/** Aggiorna ruolo/stato/dati di un profilo esistente. */
export async function updateProfile(
  profileId: string,
  updates: { role?: "driver" | "office" | "admin"; active?: boolean; full_name?: string; phone?: string | null }
): Promise<ActionResult> {
  const { supabase, profile } = await requireAdminProfile();
  if (!profile) return { ok: false, error: "Operazione non autorizzata" };

  if (profileId === profile.id && updates.role && updates.role !== "admin") {
    return {
      ok: false,
      error: "Non puoi rimuovere il ruolo admin al tuo stesso account",
    };
  }

  const { error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", profileId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/autisti");
  return { ok: true };
}
