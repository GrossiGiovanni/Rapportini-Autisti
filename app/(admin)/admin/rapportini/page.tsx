import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { listReports } from "@/lib/reports/queries";
import { formatHours, hoursSplit } from "@/lib/reports/hours";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { StatusBadge, REPORT_STATUS_LABELS } from "@/components/ui/StatusBadge";
import { formatDate, formatNumber } from "@/lib/utils";
import type { ReportStatus } from "@/types/database.types";

export const metadata: Metadata = {
  title: "Rapportini",
};

const STATUSES: ReportStatus[] = ["draft", "submitted", "approved", "rejected"];

interface SearchParams {
  da?: string;
  a?: string;
  autista?: string;
  mezzo?: string;
  stato?: string;
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireRole(["office", "admin"]);
  const params = await searchParams;

  const status = STATUSES.includes(params.stato as ReportStatus)
    ? (params.stato as ReportStatus)
    : undefined;

  const supabase = await createClient();
  const [drivers, rows] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "driver")
      .order("full_name")
      .then((res) => res.data ?? []),
    listReports({
      from: params.da || undefined,
      to: params.a || undefined,
      driverId: params.autista || undefined,
      vehiclePlate: params.mezzo?.trim() || undefined,
      status,
    }),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-gray-900">Rapportini</h1>

      <Card title="Filtri">
        <form
          method="get"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
        >
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-gray-700">Da</span>
            <input
              type="date"
              name="da"
              defaultValue={params.da}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-gray-700">A</span>
            <input
              type="date"
              name="a"
              defaultValue={params.a}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-gray-700">Autista</span>
            <select
              name="autista"
              defaultValue={params.autista ?? ""}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
            >
              <option value="">Tutti</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-gray-700">Mezzo</span>
            <input
              type="text"
              name="mezzo"
              defaultValue={params.mezzo ?? ""}
              placeholder="Targa o parte"
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-gray-700">Stato</span>
            <select
              name="stato"
              defaultValue={params.stato ?? ""}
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
          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Filtra
            </button>
            <Link
              href="/admin/rapportini"
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Azzera
            </Link>
          </div>
        </form>
      </Card>

      <DataTable
        rows={rows}
        rowKey={(row) => row.report.id}
        emptyMessage="Nessun rapportino trovato con i filtri selezionati"
        columns={[
          {
            header: "Data",
            cell: (row) => (
              <Link
                href={`/admin/rapportini/${row.report.id}`}
                className="font-medium text-brand-600 hover:underline"
              >
                {formatDate(row.report.report_date)}
              </Link>
            ),
          },
          { header: "Autista", cell: (row) => row.driver_name ?? "—" },
          { header: "Mezzo", cell: (row) => row.plate ?? "—" },
          {
            header: "Km totali",
            cell: (row) => formatNumber(row.report.total_km),
            className: "text-right",
          },
          {
            // Ore calcolate dagli orari di inizio/fine lavoro
            header: "Ore tot.",
            cell: (row) => formatHours(hoursSplit(row.report)?.worked),
            className: "text-right",
          },
          {
            header: "Ore ord.",
            cell: (row) => formatHours(hoursSplit(row.report)?.normal),
            className: "text-right",
          },
          {
            header: "Ore straord.",
            cell: (row) => formatHours(hoursSplit(row.report)?.overtime),
            className: "text-right",
          },
          {
            header: "Stato",
            cell: (row) => <StatusBadge status={row.report.status} />,
          },
        ]}
      />
    </div>
  );
}
