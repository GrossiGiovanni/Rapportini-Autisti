import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { AddProfileForm } from "@/components/forms/AddProfileForm";
import { ProfileRowActions } from "@/components/forms/ProfileRowActions";
import { DriverVehicleAssign } from "@/components/forms/DriverVehicleAssign";
import { formatDate, MAIN_VEHICLE_TYPES } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Autisti e utenti",
};

const ROLE_LABELS: Record<string, string> = {
  driver: "Autista",
  office: "Ufficio",
  admin: "Admin",
};

export default async function AdminDriversPage() {
  const current = await requireRole(["admin"]);
  const supabase = await createClient();

  const [profilesRes, mainVehiclesRes, assignmentsRes, allVehiclesRes] =
    await Promise.all([
      supabase.from("profiles").select("*").order("full_name"),
      supabase
        .from("vehicles")
        .select("id, plate, model, vehicle_type")
        .eq("active", true)
        .in("vehicle_type", MAIN_VEHICLE_TYPES)
        .order("plate"),
      supabase
        .from("driver_vehicle_assignments")
        .select("*")
        .order("valid_from", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .limit(50),
      supabase.from("vehicles").select("id, plate"),
    ]);

  const profiles = profilesRes.data ?? [];
  const mainVehicles = mainVehiclesRes.data ?? [];
  const assignments = assignmentsRes.data ?? [];

  const plateMap = new Map(
    (allVehiclesRes.data ?? []).map((v) => [v.id, v.plate])
  );
  const nameMap = new Map(profiles.map((p) => [p.id, p.full_name]));

  // Assegnazione corrente per autista (valid_to null)
  const currentAssignment = new Map<string, string>();
  for (const a of assignments) {
    if (a.valid_to === null && a.driver_id && a.vehicle_id) {
      if (!currentAssignment.has(a.driver_id)) {
        currentAssignment.set(a.driver_id, a.vehicle_id);
      }
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-gray-900">Autisti e utenti</h1>

      <DataTable
        rows={profiles}
        rowKey={(p) => p.id}
        emptyMessage="Nessun profilo presente"
        columns={[
          {
            header: "Nome",
            cell: (p) => (
              <span className="font-medium text-gray-900">{p.full_name}</span>
            ),
          },
          {
            header: "Ruolo",
            cell: (p) => ROLE_LABELS[p.role] ?? p.role,
          },
          {
            header: "Mezzo principale",
            cell: (p) =>
              p.role === "driver" ? (
                <DriverVehicleAssign
                  driverId={p.id}
                  currentVehicleId={currentAssignment.get(p.id) ?? null}
                  vehicles={mainVehicles}
                />
              ) : (
                <span className="text-gray-400">—</span>
              ),
          },
          {
            header: "Stato",
            cell: (p) =>
              p.active ? (
                <Badge color="green">Attivo</Badge>
              ) : (
                <Badge color="red">Disattivato</Badge>
              ),
          },
          {
            header: "Azioni",
            cell: (p) =>
              p.id === current.id ? (
                <span className="text-xs text-gray-400">Account corrente</span>
              ) : (
                <ProfileRowActions
                  profileId={p.id}
                  role={p.role}
                  active={p.active}
                />
              ),
          },
        ]}
      />

      <Card title="Storico assegnazioni mezzo principale">
        <DataTable
          rows={assignments}
          rowKey={(a) => a.id}
          emptyMessage="Nessuna assegnazione registrata"
          columns={[
            {
              header: "Autista",
              cell: (a) =>
                a.driver_id ? nameMap.get(a.driver_id) ?? "—" : "—",
            },
            {
              header: "Mezzo",
              cell: (a) =>
                a.vehicle_id ? plateMap.get(a.vehicle_id) ?? "—" : "—",
            },
            { header: "Dal", cell: (a) => formatDate(a.valid_from) },
            {
              header: "Al",
              cell: (a) =>
                a.valid_to === null ? (
                  <Badge color="green">In corso</Badge>
                ) : (
                  formatDate(a.valid_to)
                ),
            },
          ]}
        />
      </Card>

      <Card title="Collega nuovo utente">
        <AddProfileForm />
      </Card>
    </div>
  );
}
