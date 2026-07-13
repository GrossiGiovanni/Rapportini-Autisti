"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setVehicleActive, setVehicleType } from "@/lib/admin/actions";
import { VEHICLE_TYPE_LABELS } from "@/lib/utils";
import type { VehicleType } from "@/types/database.types";

export function VehicleRowActions({
  vehicleId,
  active,
  vehicleType,
}: {
  vehicleId: string;
  active: boolean;
  vehicleType: VehicleType;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<{ ok: boolean } & { error?: string }>) {
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Errore");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <select
        value={vehicleType}
        disabled={busy}
        onChange={(e) =>
          run(() => setVehicleType(vehicleId, e.target.value as VehicleType))
        }
        className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm"
      >
        {(Object.keys(VEHICLE_TYPE_LABELS) as VehicleType[]).map((type) => (
          <option key={type} value={type}>
            {VEHICLE_TYPE_LABELS[type]}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={busy}
        onClick={() => run(() => setVehicleActive(vehicleId, !active))}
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
