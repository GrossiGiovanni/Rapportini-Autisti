import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/profile";
import { LogoutButton } from "@/components/layout/LogoutButton";
import { Card } from "@/components/ui/Card";

/**
 * Pagina radice: smista l'utente autenticato verso l'area corretta
 * in base al ruolo. Il middleware garantisce già l'autenticazione.
 */
export default async function RootPage() {
  const profile = await getCurrentProfile();

  if (!profile) {
    // Utente autenticato ma senza riga in profiles:
    // deve essere collegato da un amministratore.
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <Card title="Profilo non configurato" className="max-w-md">
          <p className="text-sm text-gray-600">
            Il tuo account esiste ma non è ancora stato collegato a un profilo
            aziendale. Contatta un amministratore per completare la
            configurazione.
          </p>
          <div className="mt-4">
            <LogoutButton />
          </div>
        </Card>
      </main>
    );
  }

  if (!profile.active) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <Card title="Account disattivato" className="max-w-md">
          <p className="text-sm text-gray-600">
            Il tuo account è stato disattivato. Contatta un amministratore.
          </p>
          <div className="mt-4">
            <LogoutButton />
          </div>
        </Card>
      </main>
    );
  }

  if (profile.role === "driver") {
    redirect("/dashboard");
  }

  redirect("/admin");
}
