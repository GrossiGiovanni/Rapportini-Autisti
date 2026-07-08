"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setVehicleActive } from "@/lib/admin/actions";

export function VehicleRowActions({
  vehicleId,
  active,
}: {
  vehicleId: string;
  active: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    const result = await setVehicleActive(vehicleId, !active);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={toggle}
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
