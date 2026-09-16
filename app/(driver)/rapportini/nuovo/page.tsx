import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { getAssignedVehiclePlate } from "@/lib/reports/assignment";
import { ReportWizard } from "@/components/reports/ReportWizard";

export const metadata: Metadata = {
  title: "Nuovo rapportino",
};

export default async function NewReportPage() {
  const profile = await requireRole(["driver"]);
  const supabase = await createClient();

  const [itemsRes, mainVehiclePlate] = await Promise.all([
    supabase
      .from("checklist_template_items")
      .select("id, label, sort_order")
      .eq("active", true)
      .order("sort_order"),
    getAssignedVehiclePlate(profile.id),
  ]);

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-gray-900">Nuovo rapportino</h1>
      <ReportWizard
        mainVehiclePlate={mainVehiclePlate}
        checklistItems={itemsRes.data ?? []}
      />
    </div>
  );
}
