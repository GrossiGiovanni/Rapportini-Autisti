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

export interface ReportDetail {
  report: DailyReport;
  vehicle: Pick<Vehicle, "id" | "plate" | "model"> | null;
  driver_name: string | null;
  approver_name: string | null;
  routes: ReportRoute[];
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

  const [vehicleRes, routesRes, checklistRes, templatesRes, historyRes] =
    await Promise.all([
      report.vehicle_id
        ? supabase
            .from("vehicles")
            .select("id, plate, model")
            .eq("id", report.vehicle_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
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

  // Nomi di autista, approvatore e attori dello storico (visibili in base
  // alle RLS su profiles: un driver vede solo il proprio nome).
  const profileIds = new Set<string>();
  if (report.driver_id) profileIds.add(report.driver_id);
  if (report.approved_by) profileIds.add(report.approved_by);
  for (const h of historyRes.data ?? []) {
    if (h.actor_id) profileIds.add(h.actor_id);
  }

  const nameMap = new Map<string, string>();
  if (profileIds.size > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", Array.from(profileIds));
    for (const p of profiles ?? []) {
      nameMap.set(p.id, p.full_name);
    }
  }

  const history: HistoryDetailItem[] = (historyRes.data ?? []).map((h) => ({
    ...h,
    actor_name: h.actor_id ? nameMap.get(h.actor_id) ?? null : null,
  }));

  return {
    report,
    vehicle: vehicleRes.data ?? null,
    driver_name: report.driver_id
      ? nameMap.get(report.driver_id) ?? null
      : null,
    approver_name: report.approved_by
      ? nameMap.get(report.approved_by) ?? null
      : null,
    routes: routesRes.data ?? [],
    checklist,
    history,
  };
}

export interface ReportListFilters {
  from?: string;
  to?: string;
  driverId?: string;
  vehicleId?: string;
  status?: ReportStatus;
}

export interface ReportListItem {
  report: DailyReport;
  driver_name: string | null;
  plate: string | null;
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
  if (filters.vehicleId) query = query.eq("vehicle_id", filters.vehicleId);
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
      ? supabase.from("vehicles").select("id, plate").in("id", vehicleIds)
      : Promise.resolve({ data: [] as Array<{ id: string; plate: string }> }),
  ]);

  const driverMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name])
  );
  const vehicleMap = new Map(
    (vehiclesRes.data ?? []).map((v) => [v.id, v.plate])
  );

  return reports.map((report) => ({
    report,
    driver_name: report.driver_id
      ? driverMap.get(report.driver_id) ?? null
      : null,
    plate: report.vehicle_id ? vehicleMap.get(report.vehicle_id) ?? null : null,
  }));
}
