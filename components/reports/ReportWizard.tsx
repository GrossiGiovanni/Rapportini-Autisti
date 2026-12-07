"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveReport } from "@/lib/reports/actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Stepper } from "@/components/ui/Stepper";
import { CHECKLIST_STATUS_LABELS } from "@/components/ui/StatusBadge";
import {
  formatHours,
  hoursSplit,
  ORDINARY_HOURS_LIMIT,
} from "@/lib/reports/hours";
import { cn, todayISO } from "@/lib/utils";
import type {
  ChecklistStatus,
  DailyReport,
  ReportChecklistItem,
  ReportRoute,
} from "@/types/database.types";

const STEPS = [
  "Dati giornata",
  "Checklist pre-start",
  "Tratte",
  "Chiusura giornata",
  "Riepilogo e invio",
];

interface RouteForm {
  departure_place: string;
  arrival_place: string;
  customer: string;
  job_reference: string;
  notes: string;
  trailer_plate: string; // testo libero, "" = nessun semirimorchio
}

interface ChecklistAnswer {
  status: ChecklistStatus | "";
  note: string;
}

interface WizardProps {
  /**
   * Targa del mezzo principale assegnato all'autista: precompila il campo,
   * che resta comunque modificabile a mano.
   */
  mainVehiclePlate?: string | null;
  checklistItems: Array<{ id: string; label: string; sort_order: number }>;
  existing?: {
    report: DailyReport;
    routes: ReportRoute[];
    checklist: ReportChecklistItem[];
  } | null;
}

const emptyRoute: RouteForm = {
  departure_place: "",
  arrival_place: "",
  customer: "",
  job_reference: "",
  notes: "",
  trailer_plate: "",
};

function toTimeInput(value: string | null): string {
  return value ? value.slice(0, 5) : "";
}

export function ReportWizard({
  mainVehiclePlate,
  checklistItems,
  existing,
}: WizardProps) {
  const router = useRouter();
  const report = existing?.report;

  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Step 1 - Dati giornata
  const [reportDate, setReportDate] = useState(
    report?.report_date ?? todayISO()
  );
  // Targa digitata a mano; precompilata con il mezzo principale assegnato
  const [vehiclePlate, setVehiclePlate] = useState(
    report?.vehicle_plate ?? mainVehiclePlate ?? ""
  );
  const [startKm, setStartKm] = useState(
    report ? String(report.start_km) : ""
  );
  const [morningStart, setMorningStart] = useState(
    toTimeInput(report?.morning_start ?? null)
  );

  // Step 2 - Checklist
  const [checklist, setChecklist] = useState<Record<string, ChecklistAnswer>>(
    () => {
      const initial: Record<string, ChecklistAnswer> = {};
      for (const item of checklistItems) {
        const existingAnswer = existing?.checklist.find(
          (c) => c.checklist_item_id === item.id
        );
        initial[item.id] = {
          status: existingAnswer?.status ?? "",
          note: existingAnswer?.note ?? "",
        };
      }
      return initial;
    }
  );

  // Step 3 - Tratte
  const [routes, setRoutes] = useState<RouteForm[]>(() => {
    if (existing && existing.routes.length > 0) {
      return existing.routes.map((r) => ({
        departure_place: r.departure_place,
        arrival_place: r.arrival_place,
        customer: r.customer ?? "",
        job_reference: r.job_reference ?? "",
        notes: r.notes ?? "",
        trailer_plate: r.trailer_plate ?? "",
      }));
    }
    return [{ ...emptyRoute }];
  });

  // Step 4 - Chiusura giornata
  const [endKm, setEndKm] = useState(
    report?.end_km != null ? String(report.end_km) : ""
  );
  const [morningEnd, setMorningEnd] = useState(
    toTimeInput(report?.morning_end ?? null)
  );
  const [afternoonStart, setAfternoonStart] = useState(
    toTimeInput(report?.afternoon_start ?? null)
  );
  const [afternoonEnd, setAfternoonEnd] = useState(
    toTimeInput(report?.afternoon_end ?? null)
  );
  const [transferFlag, setTransferFlag] = useState(
    report?.transfer_flag ?? false
  );
  const [transferLocation, setTransferLocation] = useState(
    report?.transfer_location ?? ""
  );
  const [driverNotes, setDriverNotes] = useState(report?.driver_notes ?? "");

  // Step 5 - Conferma
  const [confirmed, setConfirmed] = useState(false);

  function updateChecklist(itemId: string, patch: Partial<ChecklistAnswer>) {
    setChecklist((prev) => ({
      ...prev,
      [itemId]: { ...prev[itemId], ...patch },
    }));
  }

  function updateRoute(index: number, patch: Partial<RouteForm>) {
    setRoutes((prev) =>
      prev.map((route, i) => (i === index ? { ...route, ...patch } : route))
    );
  }

  function validateStep(index: number): string | null {
    if (index === 0) {
      if (!reportDate) return "La data è obbligatoria";
      if (!vehiclePlate.trim()) return "Indicare la targa del mezzo";
      if (startKm === "" || Number(startKm) < 0) {
        return "I km di partenza sono obbligatori";
      }
    }
    if (index === 1) {
      // La checklist è facoltativa: si controllano solo le voci compilate.
      for (const item of checklistItems) {
        const answer = checklist[item.id];
        if (answer?.status === "not_ok" && !answer.note.trim()) {
          return `Inserire una nota per "${item.label}" (voce Non OK)`;
        }
      }
    }
    if (index === 2) {
      if (routes.length === 0) return "Inserire almeno una tratta";
      for (const [i, route] of routes.entries()) {
        if (!route.departure_place.trim() || !route.arrival_place.trim()) {
          return `Compilare partenza e arrivo della tratta ${i + 1}`;
        }
      }
    }
    if (index === 3) {
      if (endKm !== "" && Number(endKm) <= Number(startKm)) {
        return "I km di arrivo devono essere maggiori dei km di partenza";
      }
    }
    return null;
  }

  function goNext() {
    const validationError = validateStep(step);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo({ top: 0 });
  }

  function goBack() {
    setError(null);
    setStep((s) => Math.max(s - 1, 0));
    window.scrollTo({ top: 0 });
  }

  function buildPayload() {
    return {
      report_date: reportDate,
      vehicle_plate: vehiclePlate,
      start_km: startKm === "" ? undefined : startKm,
      end_km: endKm,
      morning_start: morningStart,
      morning_end: morningEnd,
      afternoon_start: afternoonStart,
      afternoon_end: afternoonEnd,
      // Ore ordinarie/straordinarie: le calcola il server dagli orari
      transfer_flag: transferFlag,
      transfer_location: transferLocation,
      driver_notes: driverNotes,
      routes: routes
        .filter((r) => r.departure_place.trim() && r.arrival_place.trim())
        .map((r) => ({
          departure_place: r.departure_place,
          arrival_place: r.arrival_place,
          customer: r.customer,
          job_reference: r.job_reference,
          notes: r.notes,
          trailer_plate: r.trailer_plate,
        })),
      checklist: Object.entries(checklist)
        .filter(([, answer]) => answer.status !== "")
        .map(([itemId, answer]) => ({
          checklist_item_id: itemId,
          status: answer.status as ChecklistStatus,
          note: answer.note,
        })),
    };
  }

  async function handleSaveDraft() {
    const firstStepError = validateStep(0);
    if (firstStepError) {
      setError(firstStepError);
      setStep(0);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await saveReport(buildPayload(), "draft", report?.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push("/rapportini/miei");
    router.refresh();
  }

  async function handleSubmit() {
    if (!confirmed) {
      setError("Confermare la correttezza dei dati prima dell'invio");
      return;
    }
    if (endKm === "") {
      setError("I km di arrivo sono obbligatori prima dell'invio");
      setStep(3);
      return;
    }
    for (let i = 0; i <= 3; i++) {
      const stepError = validateStep(i);
      if (stepError) {
        setError(stepError);
        setStep(i);
        return;
      }
    }
    setBusy(true);
    setError(null);
    const result = await saveReport(buildPayload(), "submit", report?.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(
      result.reportId ? `/rapportini/${result.reportId}` : "/rapportini/miei"
    );
    router.refresh();
  }

  // Semirimorchi distinti indicati nelle tratte (per il riepilogo)
  const usedTrailers = Array.from(
    new Set(
      routes
        .map((r) => r.trailer_plate.trim())
        .filter((plate) => plate.length > 0)
    )
  );

  // Ore ricavate dagli orari: aggiornate mentre l'autista digita
  const split = hoursSplit({
    morning_start: morningStart,
    morning_end: morningEnd,
    afternoon_start: afternoonStart,
    afternoon_end: afternoonEnd,
  });

  return (
    <div className="space-y-4">
      <Stepper steps={STEPS} current={step} />

      {report?.status === "rejected" && report.rejection_reason && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <strong>Rapportino respinto:</strong> {report.rejection_reason}
          <br />
          Correggi i dati e invialo di nuovo.
        </div>
      )}

      {/* Step 1 - Dati giornata */}
      {step === 0 && (
        <Card title="Dati giornata">
          <div className="space-y-4">
            <Input
              label="Data rapportino"
              type="date"
              required
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
            />
            <Input
              label="Mezzo / targa"
              required
              value={vehiclePlate}
              onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
              placeholder="es. FA123BC"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
            />
            {mainVehiclePlate && (
              <p className="-mt-2 text-xs text-gray-500">
                Mezzo abitualmente assegnato: {mainVehiclePlate}. Puoi
                modificarlo liberamente.
              </p>
            )}
            <Input
              label="Km partenza"
              type="number"
              inputMode="numeric"
              min={0}
              required
              value={startKm}
              onChange={(e) => setStartKm(e.target.value)}
            />
            <Input
              label="Ora inizio mattino"
              type="time"
              value={morningStart}
              onChange={(e) => setMorningStart(e.target.value)}
            />
          </div>
        </Card>
      )}

      {/* Step 2 - Checklist pre-start */}
      {step === 1 && (
        <Card title="Checklist pre-start (facoltativa)">
          <div className="space-y-4">
            <p className="text-sm text-gray-500">
              Puoi saltare questo passaggio con &quot;Avanti&quot;. Se segnali
              una voce come Non OK, la nota è obbligatoria.
            </p>
            {checklistItems.map((item) => {
              const answer = checklist[item.id];
              return (
                <div
                  key={item.id}
                  className="rounded-lg border border-gray-200 p-3"
                >
                  <p className="mb-2 text-sm font-medium text-gray-800">
                    {item.label}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(["ok", "not_ok", "na"] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => updateChecklist(item.id, { status })}
                        className={cn(
                          "rounded-lg border px-2 py-2 text-sm font-medium transition-colors",
                          answer?.status === status
                            ? status === "ok"
                              ? "border-green-600 bg-green-50 text-green-700"
                              : status === "not_ok"
                                ? "border-red-600 bg-red-50 text-red-700"
                                : "border-gray-500 bg-gray-100 text-gray-700"
                            : "border-gray-300 bg-white text-gray-600"
                        )}
                      >
                        {CHECKLIST_STATUS_LABELS[status]}
                      </button>
                    ))}
                  </div>
                  {answer?.status === "not_ok" && (
                    <div className="mt-2">
                      <Textarea
                        label="Nota (obbligatoria per Non OK)"
                        required
                        rows={2}
                        value={answer.note}
                        onChange={(e) =>
                          updateChecklist(item.id, { note: e.target.value })
                        }
                        placeholder="Descrivi il problema riscontrato…"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Step 3 - Tratte */}
      {step === 2 && (
        <Card title="Tratte del viaggio">
          <div className="space-y-4">
            {routes.map((route, index) => (
              <div
                key={index}
                className="space-y-3 rounded-lg border border-gray-200 p-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-gray-800">
                    Tratta {index + 1}
                  </p>
                  {routes.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRoutes((prev) => prev.filter((_, i) => i !== index))
                      }
                      className="text-sm text-red-600"
                    >
                      Rimuovi
                    </button>
                  )}
                </div>
                <Input
                  label="Partenza da"
                  required
                  value={route.departure_place}
                  onChange={(e) =>
                    updateRoute(index, { departure_place: e.target.value })
                  }
                />
                <Input
                  label="Arrivo a"
                  required
                  value={route.arrival_place}
                  onChange={(e) =>
                    updateRoute(index, { arrival_place: e.target.value })
                  }
                />
                <Input
                  label="Semirimorchio (se agganciato)"
                  value={route.trailer_plate}
                  onChange={(e) =>
                    updateRoute(index, {
                      trailer_plate: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="Targa semirimorchio"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                />
                <Input
                  label="Cliente (opzionale)"
                  value={route.customer}
                  onChange={(e) =>
                    updateRoute(index, { customer: e.target.value })
                  }
                />
                <Input
                  label="Commessa (opzionale)"
                  value={route.job_reference}
                  onChange={(e) =>
                    updateRoute(index, { job_reference: e.target.value })
                  }
                />
                <Input
                  label="Note (opzionali)"
                  value={route.notes}
                  onChange={(e) => updateRoute(index, { notes: e.target.value })}
                />
              </div>
            ))}
            <Button
              variant="secondary"
              fullWidth
              onClick={() =>
                setRoutes((prev) => [
                  ...prev,
                  {
                    ...emptyRoute,
                    // Il semirimorchio della tratta precedente resta agganciato
                    // finché l'autista non lo cambia.
                    trailer_plate: prev[prev.length - 1]?.trailer_plate ?? "",
                  },
                ])
              }
            >
              + Aggiungi tratta
            </Button>
          </div>
        </Card>
      )}

      {/* Step 4 - Chiusura giornata */}
      {step === 3 && (
        <Card title="Chiusura giornata">
          <div className="space-y-4">
            <Input
              label="Km arrivo"
              type="number"
              inputMode="numeric"
              min={0}
              value={endKm}
              onChange={(e) => setEndKm(e.target.value)}
            />
            {/* I due orari centrali delimitano la pausa: lasciarli vuoti
                significa giornata continuativa, contata per intero */}
            <div>
              <p className="mb-1 text-sm font-medium text-gray-700">
                Pausa{" "}
                <span className="font-normal text-gray-500">
                  — lascia vuoto se non l&apos;hai fatta
                </span>
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Fine mattino"
                  type="time"
                  value={morningEnd}
                  onChange={(e) => setMorningEnd(e.target.value)}
                />
                <Input
                  label="Inizio pomeriggio"
                  type="time"
                  value={afternoonStart}
                  onChange={(e) => setAfternoonStart(e.target.value)}
                />
              </div>
            </div>
            <Input
              label="Fine pomeriggio"
              type="time"
              value={afternoonEnd}
              onChange={(e) => setAfternoonEnd(e.target.value)}
            />
            {/* Ore calcolate dagli orari: nessun campo da compilare */}
            <div className="rounded-lg border border-brand-100 bg-brand-50 px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-brand-800">
                  Ore lavorate
                </span>
                <span className="text-base font-semibold text-brand-800">
                  {formatHours(split?.worked ?? null)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-brand-700">
                <span>Ordinarie (fino a {formatHours(ORDINARY_HOURS_LIMIT)})</span>
                <span className="font-medium">
                  {formatHours(split?.normal ?? null)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-brand-700">
                <span>Straordinarie</span>
                <span className="font-medium">
                  {formatHours(split?.overtime ?? null)}
                </span>
              </div>
              <p className="mt-2 text-xs text-brand-700">
                Calcolate dagli orari: dall&apos;inizio alla fine della
                giornata, meno la pausa indicata.
              </p>
            </div>
            <label className="flex items-center gap-3 rounded-lg border border-gray-200 p-3">
              <input
                type="checkbox"
                checked={transferFlag}
                onChange={(e) => setTransferFlag(e.target.checked)}
                className="h-5 w-5 rounded border-gray-300 text-brand-600"
              />
              <span className="text-sm font-medium text-gray-800">
                Trasferta
              </span>
            </label>
            {transferFlag && (
              <Input
                label="Località trasferta (opzionale)"
                value={transferLocation}
                onChange={(e) => setTransferLocation(e.target.value)}
              />
            )}
            <Textarea
              label="Note autista"
              value={driverNotes}
              onChange={(e) => setDriverNotes(e.target.value)}
              placeholder="Eventuali segnalazioni sulla giornata…"
            />
          </div>
        </Card>
      )}

      {/* Step 5 - Riepilogo e invio */}
      {step === 4 && (
        <div className="space-y-4">
          <Card title="Riepilogo">
            <dl className="space-y-2 text-sm">
              <SummaryRow label="Data" value={reportDate} />
              <SummaryRow label="Mezzo" value={vehiclePlate.trim() || "—"} />
              {usedTrailers.length > 0 && (
                <SummaryRow
                  label="Semirimorchi"
                  value={usedTrailers.join(", ")}
                />
              )}
              <SummaryRow label="Km partenza" value={startKm || "—"} />
              <SummaryRow label="Km arrivo" value={endKm || "—"} />
              <SummaryRow
                label="Km totali"
                value={
                  startKm !== "" && endKm !== ""
                    ? String(Number(endKm) - Number(startKm))
                    : "—"
                }
              />
              <SummaryRow
                label="Mattino"
                value={
                  morningStart || morningEnd
                    ? `${morningStart || "—"} / ${morningEnd || "—"}`
                    : "—"
                }
              />
              <SummaryRow
                label="Pomeriggio"
                value={
                  afternoonStart || afternoonEnd
                    ? `${afternoonStart || "—"} / ${afternoonEnd || "—"}`
                    : "—"
                }
              />
              <SummaryRow
                label="Ore lavorate"
                value={formatHours(split?.worked ?? null)}
              />
              <SummaryRow
                label="Ore ordinarie"
                value={formatHours(split?.normal ?? null)}
              />
              <SummaryRow
                label="Ore straordinarie"
                value={formatHours(split?.overtime ?? null)}
              />
              <SummaryRow
                label="Trasferta"
                value={
                  transferFlag
                    ? `Sì${transferLocation ? ` · ${transferLocation}` : ""}`
                    : "No"
                }
              />
            </dl>
          </Card>

          <Card title={`Tratte (${routes.length})`}>
            <ul className="space-y-2 text-sm text-gray-800">
              {routes.map((route, i) => (
                <li key={i} className="rounded-lg bg-gray-50 p-2.5">
                  <span className="font-medium">
                    {route.departure_place || "?"} → {route.arrival_place || "?"}
                  </span>
                  {route.trailer_plate.trim() && (
                    <span className="block text-gray-500">
                      Semirimorchio: {route.trailer_plate.trim()}
                    </span>
                  )}
                  {route.customer && (
                    <span className="block text-gray-500">
                      Cliente: {route.customer}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Checklist pre-start">
            <ul className="space-y-1.5 text-sm">
              {checklistItems.map((item) => {
                const answer = checklist[item.id];
                return (
                  <li key={item.id} className="flex justify-between gap-2">
                    <span className="text-gray-700">{item.label}</span>
                    <span
                      className={cn(
                        "font-medium",
                        answer?.status === "ok" && "text-green-700",
                        answer?.status === "not_ok" && "text-red-700",
                        (answer?.status === "na" || !answer?.status) &&
                          "text-gray-500"
                      )}
                    >
                      {answer?.status
                        ? CHECKLIST_STATUS_LABELS[answer.status]
                        : "—"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>

          {driverNotes && (
            <Card title="Note autista">
              <p className="whitespace-pre-wrap text-sm text-gray-700">
                {driverNotes}
              </p>
            </Card>
          )}

          <Card>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 h-5 w-5 rounded border-gray-300 text-brand-600"
              />
              <span className="text-sm text-gray-800">
                Confermo che i dati inseriti sono corretti
              </span>
            </label>
          </Card>
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        {step > 0 && (
          <Button variant="secondary" onClick={goBack} disabled={busy}>
            Indietro
          </Button>
        )}
        <div className="flex-1" />
        <Button variant="ghost" onClick={handleSaveDraft} disabled={busy}>
          Salva bozza
        </Button>
        {step < STEPS.length - 1 ? (
          <Button onClick={goNext} disabled={busy}>
            Avanti
          </Button>
        ) : (
          <Button
            variant="success"
            onClick={handleSubmit}
            disabled={busy || !confirmed}
          >
            {busy ? "Invio…" : "Invia rapportino"}
          </Button>
        )}
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right font-medium text-gray-900">{value}</dd>
    </div>
  );
}
