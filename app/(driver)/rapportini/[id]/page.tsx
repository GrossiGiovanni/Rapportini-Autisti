import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { getReportDetail } from "@/lib/reports/queries";
import { ReportDetailView } from "@/components/reports/ReportDetailView";

export const metadata: Metadata = {
  title: "Dettaglio rapportino",
};

export default async function DriverReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireRole(["driver"]);
  const { id } = await params;

  const detail = await getReportDetail(id);
  // Le RLS restituiscono null per i rapportini di altri autisti.
  if (!detail || detail.report.driver_id !== profile.id) {
    notFound();
  }

  const editable =
    detail.report.status === "draft" || detail.report.status === "rejected";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-gray-900">Rapportino</h1>
        {editable && (
          <Link
            href={`/rapportini/${id}/modifica`}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            {detail.report.status === "rejected"
              ? "Correggi e reinvia"
              : "Modifica"}
          </Link>
        )}
      </div>
      <ReportDetailView detail={detail} />
    </div>
  );
}
