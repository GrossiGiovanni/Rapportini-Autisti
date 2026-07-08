"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LogoutButton } from "@/components/layout/LogoutButton";
import type { UserRole } from "@/types/database.types";

const items: Array<{ href: string; label: string; adminOnly?: boolean }> = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/rapportini", label: "Rapportini" },
  { href: "/admin/autisti", label: "Autisti", adminOnly: true },
  { href: "/admin/mezzi", label: "Mezzi", adminOnly: true },
  { href: "/admin/export", label: "Export" },
];

/** Navigazione superiore per l'area ufficio/admin. */
export function AdminNav({
  role,
  fullName,
}: {
  role: UserRole;
  fullName: string;
}) {
  const pathname = usePathname();
  const visibleItems = items.filter((i) => !i.adminOnly || role === "admin");

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex h-14 items-center justify-between">
          <span className="text-sm font-bold text-brand-700">
            EUROSARDA · Rapportini
          </span>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-gray-600 sm:inline">
              {fullName}
            </span>
            <LogoutButton />
          </div>
        </div>
        <nav className="-mb-px flex gap-1 overflow-x-auto pb-px">
          {visibleItems.map((item) => {
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium",
                  active
                    ? "border-brand-600 text-brand-700"
                    : "border-transparent text-gray-500 hover:text-gray-800"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
