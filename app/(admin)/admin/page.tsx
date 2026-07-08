import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { listReports } from "@/lib/reports/queries";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, todayISO } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard ufficio",
};

export default async function AdminDashboardPage() {
  await requireRole(["office", "admin"]);
  const today = todayISO();

  const [todayReports, submitted, rejected] = await Promise.all([
    listReports({ from: today, to: today }, 50),
    listReports({ status: "submitted" }, 50),
    listReports({ status: "rejected" }, 50),
  ]);

  // Anomalie checklist: ultime voci "Non OK" segnalate dagli autisti.
  const supabase = await createClient();
  const { data: notOkItems } = await supabase
    .from("report_checklist_items")
    .select("id, note, checklist_item_id, report_id")
    .eq("status", "not_ok")
    .order("created_at", { ascending: false })
    .limit(15);

  const templateIds = Array.from(
    new Set(
      (notOkItems ?? [])
        .map((i) => i.checklist_item_id)
        .filter((v): v is string => !!v)
    )
  );
  const labelMap = new Map<string, string>();
  if (templateIds.length > 0) {
    const { data: templates } = await supabase
      .from("checklist_template_items")
      .select("id, label")
      .in("id", templateIds);
    for (const t of templates ?? []) labelMap.set(t.id, t.label);
  }

  const stats = [
    { label: "Rapportini di oggi", value: todayReports.length },
    { label: "Da approvare", value: submitted.length },
    { label: "Respinti", value: rejected.length },
    { label: "Anomalie checklist", value: notOkItems?.length ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <p className="text-3xl font-bold text-gray-900">{stat.value}</p>
            <p className="text-sm text-gray-500">{stat.label}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Da approvare">
          {submitted.length === 0 ? (
            <p className="text-sm text-gray-500">
              Nessun rapportino in attesa di approvazione.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {submitted.slice(0, 8).map(({ report, driver_name, plate }) => (
                <li key={report.id}>
                  <Link
                    href={`/admin/rapportini/${report.id}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <span className="text-sm text-gray-800">
                      <span className="font-medium">
                        {formatDate(report.report_date)}
                      </span>{" "}
                      · {driver_name ?? "—"} · {plate ?? "—"}
                    </span>
                    <StatusBadge status={report.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Rapportini di oggi">
          {todayReports.length === 0 ? (
            <p className="text-sm text-gray-500">
              Nessun rapportino con data odierna.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {todayReports.slice(0, 8).map(({ report, driver_name, plate }) => (
                <li key={report.id}>
                  <Link
                    href={`/admin/rapportini/${report.id}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <span className="text-sm text-gray-800">
                      <span className="font-medium">{driver_name ?? "—"}</span>{" "}
                      · {plate ?? "—"}
                    </span>
                    <StatusBadge status={report.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Respinti (in attesa di correzione)">
          {rejected.length === 0 ? (
            <p className="text-sm text-gray-500">Nessun rapportino respinto.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {rejected.slice(0, 8).map(({ report, driver_name }) => (
                <li key={report.id}>
                  <Link
                    href={`/admin/rapportini/${report.id}`}
                    className="block py-2.5 text-sm text-gray-800"
                  >
                    <span className="font-medium">
                      {formatDate(report.report_date)}
                    </span>{" "}
                    · {driver_name ?? "—"}
                    {report.rejection_reason && (
                      <span className="block text-red-600">
                        {report.rejection_reason}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Anomalie checklist (Non OK)">
          {!notOkItems || notOkItems.length === 0 ? (
            <p className="text-sm text-gray-500">
              Nessuna anomalia segnalata.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {notOkItems.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/admin/rapportini/${item.report_id}`}
                    className="block py-2.5 text-sm"
                  >
                    <span className="font-medium text-red-700">
                      {item.checklist_item_id
                        ? labelMap.get(item.checklist_item_id) ?? "Voce checklist"
                        : "Voce checklist"}
                    </span>
                    {item.note && (
                      <span className="block text-gray-600">{item.note}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <p className="text-sm text-gray-500">
        Per filtrare per data, autista, mezzo o stato vai a{" "}
        <Link href="/admin/rapportini" className="text-brand-600 underline">
          Rapportini
        </Link>
        .
      </p>
    </div>
  );
}
