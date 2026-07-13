import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { VehicleForm } from "@/components/forms/VehicleForm";
import { VehicleRowActions } from "@/components/forms/VehicleRowActions";
import { formatNumber, VEHICLE_TYPE_LABELS } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Mezzi",
};

export default async function AdminVehiclesPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("*")
    .order("plate");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-gray-900">Mezzi</h1>

      <DataTable
        rows={vehicles ?? []}
        rowKey={(v) => v.id}
        emptyMessage="Nessun mezzo registrato"
        columns={[
          {
            header: "Targa",
            cell: (v) => (
              <span className="font-medium text-gray-900">{v.plate}</span>
            ),
          },
          {
            header: "Tipologia",
            cell: (v) => VEHICLE_TYPE_LABELS[v.vehicle_type],
          },
          { header: "Modello", cell: (v) => v.model ?? "—" },
          {
            header: "Km attuali",
            cell: (v) => formatNumber(v.current_km),
            className: "text-right",
          },
          { header: "Note", cell: (v) => v.notes ?? "—" },
          {
            header: "Stato",
            cell: (v) =>
              v.active ? (
                <Badge color="green">Attivo</Badge>
              ) : (
                <Badge color="red">Disattivato</Badge>
              ),
          },
          {
            header: "Azioni",
            cell: (v) => (
              <VehicleRowActions
                vehicleId={v.id}
                active={v.active}
                vehicleType={v.vehicle_type}
              />
            ),
          },
        ]}
      />

      <Card title="Aggiungi mezzo">
        <VehicleForm />
      </Card>
    </div>
  );
}
