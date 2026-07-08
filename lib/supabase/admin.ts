import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

/**
 * Client Supabase con SERVICE ROLE KEY - SOLO LATO SERVER.
 *
 * L'import di "server-only" fa fallire la build se questo modulo viene
 * importato per errore in un Client Component.
 *
 * Bypassa le Row Level Security: usarlo solo per operazioni di sistema
 * (es. scrittura audit_log), mai per operazioni per conto dell'utente.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY o NEXT_PUBLIC_SUPABASE_URL non configurate"
    );
  }

  return createSupabaseClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
