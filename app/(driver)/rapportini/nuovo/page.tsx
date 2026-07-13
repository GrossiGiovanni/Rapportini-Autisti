import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { ReportWizard } from "@/components/reports/ReportWizard";
import { MAIN_VEHICLE_TYPES } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Nuovo rapportino",
};

export default async function NewReportPage() {
  const profile = await requireRole(["driver"]);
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
      <h1 className="mb-4 text-xl font-bold text-gray-900">Nuovo rapportino</h1>
      <ReportWizard
        vehicles={vehiclesRes.data ?? []}
        trailers={trailersRes.data ?? []}
        mainVehicleId={assignmentRes.data?.vehicle_id ?? null}
        checklistItems={itemsRes.data ?? []}
      />
    </div>
  );
}
