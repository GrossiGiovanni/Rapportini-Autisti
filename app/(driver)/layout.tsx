import { requireRole } from "@/lib/auth/profile";
import { BottomNav } from "@/components/layout/BottomNav";
import { LogoutButton } from "@/components/layout/LogoutButton";

export default async function DriverLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole(["driver"]);

  return (
    <div className="mx-auto min-h-screen max-w-lg pb-24">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
        <span className="text-sm font-bold text-brand-700">
          EUROSARDA · Rapportini
        </span>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-600">{profile.full_name}</span>
          <LogoutButton />
        </div>
      </header>
      <main className="px-4 py-4">{children}</main>
      <BottomNav />
    </div>
  );
}
