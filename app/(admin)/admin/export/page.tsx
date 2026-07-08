import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/Card";
import { REPORT_STATUS_LABELS } from "@/components/ui/StatusBadge";
import type { ReportStatus } from "@/types/database.types";

export const metadata: Metadata = {
  title: "Export CSV",
};

const STATUSES: ReportStatus[] = ["draft", "submitted", "approved", "rejected"];

export default async function AdminExportPage() {
  await requireRole(["office", "admin"]);
  const supabase = await createClient();

  const [driversRes, vehiclesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "driver")
      .order("full_name"),
    supabase.from("vehicles").select("id, plate").order("plate"),
  ]);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-bold text-gray-900">Export CSV</h1>

      <Card>
        <p className="mb-4 text-sm text-gray-600">
          Esporta i rapportini in formato CSV (separatore &quot;;&quot;,
          compatibile con Excel). Lascia vuoto un filtro per non applicarlo.
        </p>
        <form action="/api/export" method="get" className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-gray-700">
                Data da
              </span>
              <input
                type="date"
                name="da"
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-gray-700">
                Data a
              </span>
              <input
                type="date"
                name="a"
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-gray-700">Autista</span>
            <select
              name="autista"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
            >
              <option value="">Tutti</option>
              {(driversRes.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-gray-700">Mezzo</span>
            <select
              name="mezzo"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
            >
              <option value="">Tutti</option>
              {(vehiclesRes.data ?? []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-gray-700">Stato</span>
            <select
              name="stato"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
            >
              <option value="">Tutti</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {REPORT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            Scarica CSV
          </button>
        </form>
      </Card>
    </div>
  );
}
