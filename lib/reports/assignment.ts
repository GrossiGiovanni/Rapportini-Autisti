import { createClient } from "@/lib/supabase/server";

/**
 * Targa del mezzo principale attualmente assegnato a un autista
 * (assegnazione aperta, senza data di fine). Serve solo a precompilare il
 * campo testo del wizard: l'autista può sempre scrivere un'altra targa.
 */
export async function getAssignedVehiclePlate(
  driverId: string
): Promise<string | null> {
  const supabase = await createClient();

  const { data: assignment } = await supabase
    .from("driver_vehicle_assignments")
    .select("vehicle_id")
    .eq("driver_id", driverId)
    .is("valid_to", null)
    .order("valid_from", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!assignment?.vehicle_id) return null;

  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("plate")
    .eq("id", assignment.vehicle_id)
    .maybeSingle();

  return vehicle?.plate ?? null;
}
