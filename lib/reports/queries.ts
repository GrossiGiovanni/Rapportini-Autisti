import { createClient } from "@/lib/supabase/server";
import type {
  DailyReport,
  ReportChecklistItem,
  ReportRoute,
  ReportStatus,
  ReportStatusHistory,
  Vehicle,
} from "@/types/database.types";

export interface ChecklistDetailItem extends ReportChecklistItem {
  label: string;
  sort_order: number;
}

export interface HistoryDetailItem extends ReportStatusHistory {
  actor_name: string | null;
}

export type RouteDetail = ReportRoute;

export interface ReportDetail {
  report: DailyReport;
  /** Targa digitata dall'autista (fallback: anagrafica, per i dati storici). */
  vehicle_plate: string | null;
  /** Mezzo in anagrafica, se la targa digitata corrisponde a uno registrato. */
  vehicle: Pick<Vehicle, "id" | "plate" | "model" | "vehicle_type"> | null;
  driver_name: string | null;
  approver_name: string | null;
  routes: RouteDetail[];
  checklist: ChecklistDetailItem[];
  history: HistoryDetailItem[];
}

/**
 * Carica un rapportino completo (tratte, checklist, storico stati).
 * La visibilità è garantita dalle RLS: un driver ottiene null per i
 * rapportini altrui.
 */
export async function getReportDetail(id: string): Promise<ReportDetail | null> {
  const supabase = await createClient();

  const { data: report } = await supabase
    .from("daily_reports")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!report) return null;

  const [routesRes, checklistRes, templatesRes, historyRes] =
    await Promise.all([
      supabase
        .from("report_routes")
        .select("*")
        .eq("report_id", id)
        .order("route_order"),
      supabase.from("report_checklist_items").select("*").eq("report_id", id),
      supabase
        .from("checklist_template_items")
        .select("id, label, sort_order"),
      supabase
        .from("report_status_history")
        .select("*")
        .eq("report_id", id)
        .order("created_at"),
    ]);

  // Mezzo principale + semirimorchi delle tratte in un'unica query,
  // in parallelo con i nomi dei profili coinvolti (autista, approvatore,
  // attori dello storico — visibili in base alle RLS su profiles).
  const vehicleIds = new Set<string>();
  if (report.vehicle_id) vehicleIds.add(report.vehicle_id);
  for (const r of routesRes.data ?? []) {
    if (r.trailer_id) vehicleIds.add(r.trailer_id);
  }

  const profileIds = new Set<string>();
  if (report.driver_id) profileIds.add(report.driver_id);
  if (report.approved_by) profileIds.add(report.approved_by);
  for (const h of historyRes.data ?? []) {
    if (h.actor_id) profileIds.add(h.actor_id);
  }

  const [vehiclesRes, profilesRes] = await Promise.all([
    vehicleIds.size > 0
      ? supabase
          .from("vehicles")
          .select("id, plate, model, vehicle_type")
          .in("id", Array.from(vehicleIds))
      : Promise.resolve({ data: null }),
    profileIds.size > 0
      ? supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", Array.from(profileIds))
      : Promise.resolve({ data: null }),
  ]);

  const vehiclesById = new Map<
    string,
    Pick<Vehicle, "id" | "plate" | "model" | "vehicle_type">
  >();
  for (const v of vehiclesRes.data ?? []) vehiclesById.set(v.id, v);

  const nameMap = new Map<string, string>();
  for (const p of profilesRes.data ?? []) nameMap.set(p.id, p.full_name);

  // La targa digitata è la fonte di verità; l'anagrafica fa da fallback
  // per i rapportini creati prima dell'inserimento manuale.
  const routes: RouteDetail[] = (routesRes.data ?? []).map((r) => ({
    ...r,
    trailer_plate:
      r.trailer_plate ??
      (r.trailer_id ? vehiclesById.get(r.trailer_id)?.plate ?? null : null),
  }));

  const templateMap = new Map(
    (templatesRes.data ?? []).map((t) => [t.id, t])
  );

  const checklist: ChecklistDetailItem[] = (checklistRes.data ?? [])
    .map((item) => {
      const template = item.checklist_item_id
        ? templateMap.get(item.checklist_item_id)
        : undefined;
      return {
        ...item,
        label: template?.label ?? "Voce checklist",
        sort_order: template?.sort_order ?? 999,
      };
    })
    .sort((a, b) => a.sort_order - b.sort_order);

  const history: HistoryDetailItem[] = (historyRes.data ?? []).map((h) => ({
    ...h,
    actor_name: h.actor_id ? nameMap.get(h.actor_id) ?? null : null,
  }));

  const linkedVehicle = report.vehicle_id
    ? vehiclesById.get(report.vehicle_id) ?? null
    : null;

  return {
    report,
    vehicle_plate: report.vehicle_plate ?? linkedVehicle?.plate ?? null,
    vehicle: linkedVehicle,
    driver_name: report.driver_id
      ? nameMap.get(report.driver_id) ?? null
      : null,
    approver_name: report.approved_by
      ? nameMap.get(report.approved_by) ?? null
      : null,
    routes,
    checklist,
    history,
  };
}

export interface ReportListFilters {
  from?: string;
  to?: string;
  driverId?: string;
  /** Targa del mezzo (testo digitato dall'autista o targa in anagrafica). */
  vehiclePlate?: string;
  status?: ReportStatus;
}

export interface ReportListItem {
  report: DailyReport;
  driver_name: string | null;
  plate: string | null;
  vehicle_type: string | null;
}

/**
 * Elenco rapportini con nome autista e targa, filtrabile.
 * Usato dalla dashboard admin, dalla lista rapportini e dall'export CSV.
 */
export async function listReports(
  filters: ReportListFilters = {},
  limit = 500
): Promise<ReportListItem[]> {
  const supabase = await createClient();

  let query = supabase
    .from("daily_reports")
    .select("*")
    .order("report_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (filters.from) query = query.gte("report_date", filters.from);
  if (filters.to) query = query.lte("report_date", filters.to);
  if (filters.driverId) query = query.eq("driver_id", filters.driverId);
  if (filters.vehiclePlate) {
    // Ricerca parziale e insensibile alle maiuscole sulla targa digitata
    const escaped = filters.vehiclePlate.replace(/[%_\\]/g, "\\$&");
    query = query.ilike("vehicle_plate", `%${escaped}%`);
  }
  if (filters.status) query = query.eq("status", filters.status);

  const { data: reports } = await query;
  if (!reports || reports.length === 0) return [];

  const driverIds = Array.from(
    new Set(reports.map((r) => r.driver_id).filter((v): v is string => !!v))
  );
  const vehicleIds = Array.from(
    new Set(reports.map((r) => r.vehicle_id).filter((v): v is string => !!v))
  );

  const [profilesRes, vehiclesRes] = await Promise.all([
    driverIds.length > 0
      ? supabase.from("profiles").select("id, full_name").in("id", driverIds)
      : Promise.resolve({ data: [] as Array<{ id: string; full_name: string }> }),
    vehicleIds.length > 0
      ? supabase
          .from("vehicles")
          .select("id, plate, vehicle_type")
          .in("id", vehicleIds)
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            plate: string;
            vehicle_type: string;
          }>,
        }),
  ]);

  const driverMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name])
  );
  const vehicleMap = new Map((vehiclesRes.data ?? []).map((v) => [v.id, v]));

  return reports.map((report) => {
    const vehicle = report.vehicle_id
      ? vehicleMap.get(report.vehicle_id)
      : undefined;
    return {
      report,
      driver_name: report.driver_id
        ? driverMap.get(report.driver_id) ?? null
        : null,
      plate: report.vehicle_plate ?? vehicle?.plate ?? null,
      vehicle_type: vehicle?.vehicle_type ?? null,
    };
  });
}

/**
 * Targhe dei semirimorchi usati (distinte, in ordine di tratta) per ciascun
 * rapportino. Usato dall'export CSV.
 */
export async function getTrailerPlatesByReport(
  reportIds: string[]
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  if (reportIds.length === 0) return result;

  const supabase = await createClient();

  const routes: Array<{
    report_id: string | null;
    trailer_plate: string | null;
    route_order: number;
  }> = [];
  // in() a blocchi per evitare URL troppo lunghe
  for (let i = 0; i < reportIds.length; i += 200) {
    const chunk = reportIds.slice(i, i + 200);
    const { data } = await supabase
      .from("report_routes")
      .select("report_id, trailer_plate, route_order")
      .in("report_id", chunk)
      .not("trailer_plate", "is", null)
      .order("route_order");
    routes.push(...(data ?? []));
  }

  for (const route of routes) {
    if (!route.report_id || !route.trailer_plate) continue;
    const list = result.get(route.report_id) ?? [];
    if (!list.includes(route.trailer_plate)) list.push(route.trailer_plate);
    result.set(route.report_id, list);
  }
  return result;
}
