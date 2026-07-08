import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database.types";

/**
 * Restituisce il profilo dell'utente autenticato, o null se non autenticato
 * o senza riga in profiles.
 */
export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return profile;
}

/**
 * Garantisce che l'utente sia autenticato, con profilo attivo e uno dei
 * ruoli richiesti. In caso contrario redirige.
 */
export async function requireRole(roles: UserRole[]): Promise<Profile> {
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect("/login");
  }

  if (!roles.includes(profile.role) || !profile.active) {
    redirect("/");
  }

  return profile;
}
