"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { assignMainVehicle } from "@/lib/admin/actions";
import { VEHICLE_TYPE_LABELS } from "@/lib/utils";
import type { VehicleType } from "@/types/database.types";

/**
 * Select del mezzo principale di un autista (solo trattori e motrici).
 * Cambiando il valore, l'assegnazione corrente viene chiusa e ne viene
 * aperta una nuova (lo storico resta in driver_vehicle_assignments).
 */
export function DriverVehicleAssign({
  driverId,
  currentVehicleId,
  vehicles,
}: {
  driverId: string;
  currentVehicleId: string | null;
  vehicles: Array<{
    id: string;
    plate: string;
    model: string | null;
    vehicle_type: VehicleType;
  }>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleChange(vehicleId: string) {
    setBusy(true);
    setError(null);
    const result = await assignMainVehicle(driverId, vehicleId || null);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-1">
      <select
        value={currentVehicleId ?? ""}
        disabled={busy}
        onChange={(e) => handleChange(e.target.value)}
        className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm"
      >
        <option value="">Nessun mezzo assegnato</option>
        {vehicles.map((v) => (
          <option key={v.id} value={v.id}>
            {v.plate} — {VEHICLE_TYPE_LABELS[v.vehicle_type]}
          </option>
        ))}
      </select>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
