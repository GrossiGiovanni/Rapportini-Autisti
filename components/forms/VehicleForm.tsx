"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveVehicle } from "@/lib/admin/actions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { VEHICLE_TYPE_LABELS } from "@/lib/utils";
import type { VehicleType } from "@/types/database.types";

export function VehicleForm() {
  const router = useRouter();
  const [plate, setPlate] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("trattore");
  const [model, setModel] = useState("");
  const [currentKm, setCurrentKm] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const result = await saveVehicle({
      plate,
      vehicle_type: vehicleType,
      model,
      current_km: currentKm,
      active: true,
      notes,
    });

    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setPlate("");
    setModel("");
    setCurrentKm("");
    setNotes("");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Targa"
          required
          value={plate}
          onChange={(e) => setPlate(e.target.value.toUpperCase())}
        />
        <Select
          label="Tipologia"
          required
          value={vehicleType}
          onChange={(e) => setVehicleType(e.target.value as VehicleType)}
        >
          {(Object.keys(VEHICLE_TYPE_LABELS) as VehicleType[]).map((type) => (
            <option key={type} value={type}>
              {VEHICLE_TYPE_LABELS[type]}
            </option>
          ))}
        </Select>
      </div>
      <Input
        label="Modello"
        value={model}
        onChange={(e) => setModel(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Km attuali"
          type="number"
          inputMode="numeric"
          min={0}
          value={currentKm}
          onChange={(e) => setCurrentKm(e.target.value)}
        />
        <Input
          label="Note"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? "Salvataggio…" : "Aggiungi mezzo"}
      </Button>
    </form>
  );
}
