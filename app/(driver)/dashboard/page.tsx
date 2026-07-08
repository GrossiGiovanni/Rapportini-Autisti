import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DriverDashboardPage() {
  const profile = await requireRole(["driver"]);
  const supabase = await createClient();

  const [rejectedRes, recentRes] = await Promise.all([
    supabase
      .from("daily_reports")
      .select("id, report_date, rejection_reason")
      .eq("driver_id", profile.id)
      .eq("status", "rejected")
      .order("report_date", { ascending: false }),
    supabase
      .from("daily_reports")
      .select("id, report_date, status, start_km, end_km")
      .eq("driver_id", profile.id)
      .order("report_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const rejected = rejectedRes.data ?? [];
  const recent = recentRes.data ?? [];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">
        Ciao, {profile.full_name.split(" ")[0]}
      </h1>

      <Link
        href="/rapportini/nuovo"
        className="block rounded-xl bg-brand-600 p-5 text-center text-lg font-semibold text-white shadow hover:bg-brand-700"
      >
        + Nuovo rapportino
      </Link>

      {rejected.length > 0 && (
        <Card title="Da correggere" className="border-red-200 bg-red-50">
          <ul className="space-y-2">
            {rejected.map((report) => (
              <li key={report.id}>
                <Link
                  href={`/rapportini/${report.id}`}
                  className="block rounded-lg bg-white p-3 text-sm shadow-sm"
                >
                  <span className="font-medium text-gray-900">
                    Rapportino del {formatDate(report.report_date)}
                  </span>
                  {report.rejection_reason && (
                    <span className="mt-0.5 block text-red-700">
                      {report.rejection_reason}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Ultimi rapportini">
        {recent.length === 0 ? (
          <p className="text-sm text-gray-500">
            Nessun rapportino compilato finora.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {recent.map((report) => (
              <li key={report.id}>
                <Link
                  href={`/rapportini/${report.id}`}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <span className="text-sm font-medium text-gray-900">
                    {formatDate(report.report_date)}
                  </span>
                  <StatusBadge status={report.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/rapportini/miei"
          className="mt-3 block text-center text-sm font-medium text-brand-600"
        >
          Vedi tutti →
        </Link>
      </Card>
    </div>
  );
}
