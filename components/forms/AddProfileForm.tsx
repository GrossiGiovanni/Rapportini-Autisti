"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addProfile } from "@/lib/admin/actions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

/**
 * Collega un utente Supabase Auth (creato dalla dashboard Supabase)
 * a un profilo aziendale con ruolo.
 */
export function AddProfileForm() {
  const router = useRouter();
  const [uuid, setUuid] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"driver" | "office" | "admin">("driver");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(false);

    const result = await addProfile({
      id: uuid.trim(),
      full_name: fullName,
      role,
      phone,
    });

    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSuccess(true);
    setUuid("");
    setFullName("");
    setPhone("");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <p className="text-sm text-gray-600">
        Crea prima l&apos;utente nella dashboard Supabase (Authentication →
        Users), poi incolla qui il suo UUID per collegarlo a un profilo.
      </p>
      <Input
        label="UUID utente Supabase"
        required
        value={uuid}
        onChange={(e) => setUuid(e.target.value)}
        placeholder="es. 6f3c1a2b-…"
      />
      <Input
        label="Nome e cognome"
        required
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <Select
          label="Ruolo"
          required
          value={role}
          onChange={(e) =>
            setRole(e.target.value as "driver" | "office" | "admin")
          }
        >
          <option value="driver">Autista</option>
          <option value="office">Ufficio</option>
          <option value="admin">Amministratore</option>
        </Select>
        <Input
          label="Telefono"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          Profilo creato correttamente.
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? "Salvataggio…" : "Aggiungi profilo"}
      </Button>
    </form>
  );
}
