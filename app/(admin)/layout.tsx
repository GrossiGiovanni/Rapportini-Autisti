import { requireRole } from "@/lib/auth/profile";
import { AdminNav } from "@/components/layout/AdminNav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole(["office", "admin"]);

  return (
    <div className="min-h-screen">
      <AdminNav role={profile.role} fullName={profile.full_name} />
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
