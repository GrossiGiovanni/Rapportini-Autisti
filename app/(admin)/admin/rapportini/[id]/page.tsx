import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { getReportDetail } from "@/lib/reports/queries";
import { ReportDetailView } from "@/components/reports/ReportDetailView";
import { ApproveRejectPanel } from "@/components/reports/ApproveRejectPanel";

export const metadata: Metadata = {
  title: "Dettaglio rapportino",
};

export default async function AdminReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["office", "admin"]);
  const { id } = await params;

  const detail = await getReportDetail(id);
  if (!detail) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Rapportino</h1>
        <Link
          href="/admin/rapportini"
          className="text-sm font-medium text-brand-600 hover:underline"
        >
          ← Torna all&apos;elenco
        </Link>
      </div>

      <ReportDetailView detail={detail} officeView />

      {detail.report.status === "submitted" && (
        <ApproveRejectPanel reportId={detail.report.id} />
      )}
    </div>
  );
}
