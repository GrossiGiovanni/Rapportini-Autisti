import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth/profile";
import { getTrailerPlatesByReport, listReports } from "@/lib/reports/queries";
import { buildCsv, csvDecimal } from "@/lib/export/csv";
import { hoursSplit } from "@/lib/reports/hours";
import { VEHICLE_TYPE_LABELS } from "@/lib/utils";
import type { ReportStatus, VehicleType } from "@/types/database.types";

const STATUSES: ReportStatus[] = ["draft", "submitted", "approved", "rejected"];

const STATUS_LABELS: Record<ReportStatus, string> = {
  draft: "Bozza",
  submitted: "Inviato",
  approved: "Approvato",
  rejected: "Respinto",
};

/**
 * Export CSV dei rapportini (solo office/admin).
 * Filtri via query string: da, a, autista, mezzo, stato.
 */
export async function GET(request: Request) {
  const profile = await getCurrentProfile();

  if (!profile || !profile.active) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }
  if (profile.role !== "office" && profile.role !== "admin") {
    return NextResponse.json(
      { error: "Operazione non autorizzata" },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("stato") ?? "";
  const status = STATUSES.includes(statusParam as ReportStatus)
    ? (statusParam as ReportStatus)
    : undefined;

  const rows = await listReports(
    {
      from: searchParams.get("da") || undefined,
      to: searchParams.get("a") || undefined,
      driverId: searchParams.get("autista") || undefined,
      vehiclePlate: searchParams.get("mezzo")?.trim() || undefined,
      status,
    },
    5000
  );

  const trailersByReport = await getTrailerPlatesByReport(
    rows.map((r) => r.report.id)
  );

  const csv = buildCsv(
    [
      "Data",
      "Autista",
      "Targa",
      "Tipo mezzo",
      "Semirimorchi",
      "Km partenza",
      "Km arrivo",
      "Km totali",
      "Mattino dalle",
      "Mattino alle",
      "Pomeriggio dalle",
      "Pomeriggio alle",
      "Ore totali",
      "Ore ordinarie",
      "Ore straordinarie",
      "Trasferta",
      "Stato",
      "Note autista",
      "Note ufficio",
    ],
    rows.map(({ report, driver_name, plate, vehicle_type }) => {
      // Ore ricavate dagli orari: nessun inserimento manuale. Calcolate qui
      // e non lette dalle colonne, così valgono anche sui rapportini salvati
      // prima della regola ordinario/straordinario.
      const hours = hoursSplit(report);

      return [
        report.report_date,
        driver_name,
        plate,
        vehicle_type
          ? VEHICLE_TYPE_LABELS[vehicle_type as VehicleType] ?? vehicle_type
          : null,
        trailersByReport.get(report.id)?.join(", ") ?? null,
        report.start_km,
        report.end_km,
        report.total_km,
        // Postgres restituisce "08:00:00": in CSV basta HH:MM.
        report.morning_start?.slice(0, 5) ?? null,
        report.morning_end?.slice(0, 5) ?? null,
        report.afternoon_start?.slice(0, 5) ?? null,
        report.afternoon_end?.slice(0, 5) ?? null,
        csvDecimal(hours?.worked),
        csvDecimal(hours?.normal),
        csvDecimal(hours?.overtime),
        report.transfer_flag
          ? `Sì${report.transfer_location ? ` - ${report.transfer_location}` : ""}`
          : "No",
        STATUS_LABELS[report.status],
        report.driver_notes,
        report.office_notes,
      ];
    })
  );

  const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rapportini_${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
