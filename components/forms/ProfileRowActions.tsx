"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateProfile } from "@/lib/admin/actions";
import type { UserRole } from "@/types/database.types";

export function ProfileRowActions({
  profileId,
  role,
  active,
}: {
  profileId: string;
  role: UserRole;
  active: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(updates: {
    role?: UserRole;
    active?: boolean;
  }) {
    setBusy(true);
    setError(null);
    const result = await updateProfile(profileId, updates);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <select
        value={role}
        disabled={busy}
        onChange={(e) => run({ role: e.target.value as UserRole })}
        className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm"
      >
        <option value="driver">Autista</option>
        <option value="office">Ufficio</option>
        <option value="admin">Admin</option>
      </select>
      <button
        type="button"
        disabled={busy}
        onClick={() => run({ active: !active })}
        className={
          active
            ? "rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
            : "rounded-lg border border-green-300 px-3 py-1.5 text-sm font-medium text-green-700 hover:bg-green-50"
        }
      >
        {active ? "Disattiva" : "Attiva"}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
