import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { AddProfileForm } from "@/components/forms/AddProfileForm";
import { ProfileRowActions } from "@/components/forms/ProfileRowActions";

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

  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .order("full_name");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-gray-900">Autisti e utenti</h1>

      <DataTable
        rows={profiles ?? []}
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
          { header: "Telefono", cell: (p) => p.phone ?? "—" },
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

      <Card title="Collega nuovo utente">
        <AddProfileForm />
      </Card>
    </div>
  );
}
