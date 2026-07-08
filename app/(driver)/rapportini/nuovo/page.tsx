import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { ReportWizard } from "@/components/reports/ReportWizard";

export const metadata: Metadata = {
  title: "Nuovo rapportino",
};

export default async function NewReportPage() {
  await requireRole(["driver"]);
  const supabase = await createClient();

  const [vehiclesRes, itemsRes] = await Promise.all([
    supabase
      .from("vehicles")
      .select("id, plate, model")
      .eq("active", true)
      .order("plate"),
    supabase
      .from("checklist_template_items")
      .select("id, label, sort_order")
      .eq("active", true)
      .order("sort_order"),
  ]);

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-gray-900">Nuovo rapportino</h1>
      <ReportWizard
        vehicles={vehiclesRes.data ?? []}
        checklistItems={itemsRes.data ?? []}
      />
    </div>
  );
}
