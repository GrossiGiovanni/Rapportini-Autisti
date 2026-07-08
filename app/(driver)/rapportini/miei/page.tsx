import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatNumber } from "@/lib/utils";

export const metadata: Metadata = {
  title: "I miei rapportini",
};

export default async function MyReportsPage() {
  const profile = await requireRole(["driver"]);
  const supabase = await createClient();

  const { data: reports } = await supabase
    .from("daily_reports")
    .select("id, report_date, status, total_km, vehicle_id")
    .eq("driver_id", profile.id)
    .order("report_date", { ascending: false })
    .order("created_at", { ascending: false });

  const vehicleIds = Array.from(
    new Set((reports ?? []).map((r) => r.vehicle_id).filter((v): v is string => !!v))
  );
  const vehicleMap = new Map<string, string>();
  if (vehicleIds.length > 0) {
    const { data: vehicles } = await supabase
      .from("vehicles")
      .select("id, plate")
      .in("id", vehicleIds);
    for (const v of vehicles ?? []) vehicleMap.set(v.id, v.plate);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">I miei rapportini</h1>

      {!reports || reports.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
          Nessun rapportino compilato.{" "}
          <Link href="/rapportini/nuovo" className="text-brand-600 underline">
            Creane uno
          </Link>
        </p>
      ) : (
        <ul className="space-y-2">
          {reports.map((report) => (
            <li key={report.id}>
              <Link
                href={`/rapportini/${report.id}`}
                className="block rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-gray-900">
                    {formatDate(report.report_date)}
                  </span>
                  <StatusBadge status={report.status} />
                </div>
                <p className="mt-1 text-sm text-gray-500">
                  {report.vehicle_id
                    ? vehicleMap.get(report.vehicle_id) ?? "—"
                    : "—"}{" "}
                  · {formatNumber(report.total_km, " km")}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
