import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { getReportDetail } from "@/lib/reports/queries";
import { ReportWizard } from "@/components/reports/ReportWizard";
import { MAIN_VEHICLE_TYPES } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Modifica rapportino",
};

export default async function EditReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireRole(["driver"]);
  const { id } = await params;

  const detail = await getReportDetail(id);
  if (!detail || detail.report.driver_id !== profile.id) {
    notFound();
  }

  // Un rapportino inviato o approvato non è più modificabile dal driver.
  if (detail.report.status !== "draft" && detail.report.status !== "rejected") {
    redirect(`/rapportini/${id}`);
  }

  const supabase = await createClient();
  const [vehiclesRes, trailersRes, itemsRes, assignmentRes] =
    await Promise.all([
      supabase
        .from("vehicles")
        .select("id, plate, model, vehicle_type")
        .eq("active", true)
        .in("vehicle_type", MAIN_VEHICLE_TYPES)
        .order("plate"),
      supabase
        .from("vehicles")
        .select("id, plate, model")
        .eq("active", true)
        .eq("vehicle_type", "semirimorchio")
        .order("plate"),
      supabase
        .from("checklist_template_items")
        .select("id, label, sort_order")
        .eq("active", true)
        .order("sort_order"),
      supabase
        .from("driver_vehicle_assignments")
        .select("vehicle_id")
        .eq("driver_id", profile.id)
        .is("valid_to", null)
        .order("valid_from", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-gray-900">
        Modifica rapportino
      </h1>
      <ReportWizard
        vehicles={vehiclesRes.data ?? []}
        trailers={trailersRes.data ?? []}
        mainVehicleId={assignmentRes.data?.vehicle_id ?? null}
        checklistItems={itemsRes.data ?? []}
        existing={{
          report: detail.report,
          routes: detail.routes,
          checklist: detail.checklist,
        }}
      />
    </div>
  );
}
