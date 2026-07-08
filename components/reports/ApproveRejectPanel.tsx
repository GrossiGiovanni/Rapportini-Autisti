"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { approveReport, rejectReport } from "@/lib/reports/actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Textarea";

export function ApproveRejectPanel({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [officeNotes, setOfficeNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleApprove() {
    setBusy(true);
    setError(null);
    const result = await approveReport(reportId, officeNotes);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  async function handleReject() {
    if (!rejectionReason.trim()) {
      setError("La motivazione del rifiuto è obbligatoria");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await rejectReport(reportId, rejectionReason, officeNotes);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <Card title="Controllo ufficio">
      <div className="space-y-3">
        <Textarea
          label="Note ufficio (opzionali)"
          value={officeNotes}
          onChange={(e) => setOfficeNotes(e.target.value)}
          placeholder="Annotazioni interne sul rapportino…"
        />

        {showRejectForm && (
          <Textarea
            label="Motivazione del rifiuto"
            required
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Spiega all'autista cosa deve correggere…"
          />
        )}

        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {!showRejectForm ? (
            <>
              <Button variant="success" onClick={handleApprove} disabled={busy}>
                {busy ? "Attendere…" : "Approva"}
              </Button>
              <Button
                variant="danger"
                onClick={() => setShowRejectForm(true)}
                disabled={busy}
              >
                Respingi…
              </Button>
            </>
          ) : (
            <>
              <Button variant="danger" onClick={handleReject} disabled={busy}>
                {busy ? "Attendere…" : "Conferma rifiuto"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowRejectForm(false);
                  setError(null);
                }}
                disabled={busy}
              >
                Annulla
              </Button>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
