"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  reportDraftSchema,
  reportSubmitSchema,
} from "@/lib/validations/report";
import { normalHours, overtimeHours } from "@/lib/reports/hours";
import {
  MAIN_VEHICLE_TYPES,
  normalizePlate,
  platesMatch,
} from "@/lib/utils";
import type { Json, VehicleType } from "@/types/database.types";

export type ActionResult =
  | { ok: true; reportId?: string }
  | { ok: false; error: string };

function revalidateReportPages() {
  revalidatePath("/dashboard");
  revalidatePath("/rapportini/miei");
  revalidatePath("/admin");
  revalidatePath("/admin/rapportini");
}

/** Scrive una riga di audit log (service role, solo lato server). */
async function writeAudit(params: {
  companyId: string | null;
  entityType: string;
  entityId: string;
  action: string;
  actorId: string;
  newData?: Json;
}) {
  try {
    const admin = createAdminClient();
    await admin.from("audit_log").insert({
      company_id: params.companyId,
      entity_type: params.entityType,
      entity_id: params.entityId,
      action: params.action,
      actor_id: params.actorId,
      new_data: params.newData ?? null,
    });
  } catch {
    // L'audit log non deve bloccare l'operazione principale.
  }
}

/**
 * Crea o aggiorna un rapportino (bozza o invio definitivo).
 * Le RLS garantiscono comunque che il driver operi solo sui propri
 * rapportini in stato draft/rejected.
 */
export async function saveReport(
  input: unknown,
  mode: "draft" | "submit",
  reportId?: string
): Promise<ActionResult> {
  const schema = mode === "submit" ? reportSubmitSchema : reportDraftSchema;
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.errors[0]?.message ?? "Dati non validi",
    };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Non autenticato" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "driver" || !profile.active) {
    return {
      ok: false,
      error: "Solo gli autisti attivi possono compilare rapportini",
    };
  }

  // La checklist è facoltativa: lo schema Zod garantisce comunque la nota
  // obbligatoria sulle voci compilate come Non OK.

  // Mezzo e semirimorchio sono testo libero. L'anagrafica serve solo a
  // riconoscere la targa digitata e agganciare il rapportino al mezzo
  // registrato (filtri e statistiche continuano a funzionare); se la targa
  // non corrisponde a nulla, resta comunque salvata come testo.
  const vehiclePlate = normalizePlate(data.vehicle_plate);
  const { data: registry } = await supabase
    .from("vehicles")
    .select("id, plate, vehicle_type");

  const matchVehicle = (plate: string | null, types: VehicleType[]) =>
    (registry ?? []).find(
      (v) => platesMatch(v.plate, plate) && types.includes(v.vehicle_type)
    )?.id ?? null;

  const reportFields = {
    company_id: profile.company_id,
    driver_id: user.id,
    vehicle_plate: vehiclePlate,
    vehicle_id: matchVehicle(vehiclePlate, MAIN_VEHICLE_TYPES),
    report_date: data.report_date,
    morning_start: data.morning_start,
    morning_end: data.morning_end,
    afternoon_start: data.afternoon_start,
    afternoon_end: data.afternoon_end,
    start_km: data.start_km,
    end_km: data.end_km,
    // Ricavate dagli orari: fino a ORDINARY_HOURS_LIMIT ordinarie, il resto
    // straordinario. Salvate anche a DB per le interrogazioni dirette (paghe).
    normal_hours: normalHours(data),
    overtime_hours: overtimeHours(data),
    transfer_flag: data.transfer_flag,
    transfer_location: data.transfer_flag ? data.transfer_location : null,
    driver_notes: data.driver_notes,
    status: "draft" as const,
  };

  let id = reportId ?? null;

  if (id) {
    const { data: existing } = await supabase
      .from("daily_reports")
      .select("id, status, driver_id")
      .eq("id", id)
      .maybeSingle();

    if (!existing) return { ok: false, error: "Rapportino non trovato" };
    if (existing.driver_id !== user.id) {
      return { ok: false, error: "Non autorizzato" };
    }
    if (existing.status !== "draft" && existing.status !== "rejected") {
      return { ok: false, error: "Il rapportino non è più modificabile" };
    }

    const { error } = await supabase
      .from("daily_reports")
      .update(reportFields)
      .eq("id", id);
    if (error) {
      return { ok: false, error: `Errore salvataggio: ${error.message}` };
    }

    // Tratte e checklist vengono riscritte per intero.
    await supabase.from("report_routes").delete().eq("report_id", id);
    await supabase.from("report_checklist_items").delete().eq("report_id", id);
  } else {
    const { data: inserted, error } = await supabase
      .from("daily_reports")
      .insert(reportFields)
      .select("id")
      .single();
    if (error || !inserted) {
      return {
        ok: false,
        error: `Errore creazione rapportino: ${error?.message ?? ""}`,
      };
    }
    id = inserted.id;
  }

  if (data.routes.length > 0) {
    const { error } = await supabase.from("report_routes").insert(
      data.routes.map((route, index) => {
        const trailerPlate = normalizePlate(route.trailer_plate);
        return {
          report_id: id,
          company_id: profile.company_id,
          route_order: index + 1,
          departure_place: route.departure_place,
          arrival_place: route.arrival_place,
          customer: route.customer,
          job_reference: route.job_reference,
          notes: route.notes,
          trailer_plate: trailerPlate,
          trailer_id: matchVehicle(trailerPlate, ["semirimorchio"]),
        };
      })
    );
    if (error) {
      return { ok: false, error: `Errore salvataggio tratte: ${error.message}` };
    }
  }

  if (data.checklist.length > 0) {
    const { error } = await supabase.from("report_checklist_items").insert(
      data.checklist.map((item) => ({
        report_id: id,
        checklist_item_id: item.checklist_item_id,
        status: item.status,
        note: item.note,
      }))
    );
    if (error) {
      return {
        ok: false,
        error: `Errore salvataggio checklist: ${error.message}`,
      };
    }
  }

  if (mode === "submit") {
    const { error } = await supabase
      .from("daily_reports")
      .update({
        status: "submitted",
        submitted_at: new Date().toISOString(),
        rejection_reason: null,
      })
      .eq("id", id);
    if (error) {
      return { ok: false, error: `Errore invio: ${error.message}` };
    }

    await writeAudit({
      companyId: profile.company_id,
      entityType: "daily_reports",
      entityId: id!,
      action: "submit",
      actorId: user.id,
    });
  }

  revalidateReportPages();
  return { ok: true, reportId: id ?? undefined };
}

/** Approva un rapportino inviato (solo office/admin). */
export async function approveReport(
  reportId: string,
  officeNotes?: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Non autenticato" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profile ||
    !profile.active ||
    (profile.role !== "office" && profile.role !== "admin")
  ) {
    return { ok: false, error: "Operazione non autorizzata" };
  }

  const { data: report } = await supabase
    .from("daily_reports")
    .select("id, status, company_id")
    .eq("id", reportId)
    .maybeSingle();

  if (!report) return { ok: false, error: "Rapportino non trovato" };
  if (report.status !== "submitted") {
    return {
      ok: false,
      error: "Solo i rapportini in stato Inviato possono essere approvati",
    };
  }

  const trimmedNotes = officeNotes?.trim();
  const { error } = await supabase
    .from("daily_reports")
    .update({
      status: "approved",
      approved_at: new Date().toISOString(),
      approved_by: user.id,
      ...(trimmedNotes ? { office_notes: trimmedNotes } : {}),
    })
    .eq("id", reportId);

  if (error) {
    return { ok: false, error: `Errore approvazione: ${error.message}` };
  }

  await writeAudit({
    companyId: report.company_id,
    entityType: "daily_reports",
    entityId: reportId,
    action: "approve",
    actorId: user.id,
  });

  revalidateReportPages();
  revalidatePath(`/admin/rapportini/${reportId}`);
  return { ok: true, reportId };
}

/** Respinge un rapportino inviato con motivazione obbligatoria. */
export async function rejectReport(
  reportId: string,
  reason: string,
  officeNotes?: string
): Promise<ActionResult> {
  const trimmedReason = reason?.trim();
  if (!trimmedReason) {
    return { ok: false, error: "La motivazione del rifiuto è obbligatoria" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Non autenticato" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profile ||
    !profile.active ||
    (profile.role !== "office" && profile.role !== "admin")
  ) {
    return { ok: false, error: "Operazione non autorizzata" };
  }

  const { data: report } = await supabase
    .from("daily_reports")
    .select("id, status, company_id")
    .eq("id", reportId)
    .maybeSingle();

  if (!report) return { ok: false, error: "Rapportino non trovato" };
  if (report.status !== "submitted") {
    return {
      ok: false,
      error: "Solo i rapportini in stato Inviato possono essere respinti",
    };
  }

  const trimmedNotes = officeNotes?.trim();
  const { error } = await supabase
    .from("daily_reports")
    .update({
      status: "rejected",
      rejection_reason: trimmedReason,
      ...(trimmedNotes ? { office_notes: trimmedNotes } : {}),
    })
    .eq("id", reportId);

  if (error) {
    return { ok: false, error: `Errore rifiuto: ${error.message}` };
  }

  await writeAudit({
    companyId: report.company_id,
    entityType: "daily_reports",
    entityId: reportId,
    action: "reject",
    actorId: user.id,
    newData: { rejection_reason: trimmedReason },
  });

  revalidateReportPages();
  revalidatePath(`/admin/rapportini/${reportId}`);
  return { ok: true, reportId };
}
