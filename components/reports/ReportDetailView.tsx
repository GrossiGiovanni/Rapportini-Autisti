import { Card } from "@/components/ui/Card";
import {
  ChecklistStatusBadge,
  REPORT_STATUS_LABELS,
  StatusBadge,
} from "@/components/ui/StatusBadge";
import { formatHours, hoursSplit } from "@/lib/reports/hours";
import type { ReportDetail } from "@/lib/reports/queries";
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatTime,
  VEHICLE_TYPE_LABELS,
} from "@/lib/utils";
import type { ReportStatus } from "@/types/database.types";

interface ReportDetailViewProps {
  detail: ReportDetail;
  /** Mostra note ufficio e storico completo (area office/admin). */
  officeView?: boolean;
}

/** Vista di dettaglio completa di un rapportino, in sola lettura. */
export function ReportDetailView({ detail, officeView = false }: ReportDetailViewProps) {
  const {
    report,
    vehicle_plate,
    vehicle,
    driver_name,
    approver_name,
    routes,
    checklist,
    history,
  } = detail;

  // Ore ricavate dagli orari: fino a 10h 30m ordinarie, il resto straordinario
  const hours = hoursSplit(report);

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold text-gray-900">
              {formatDate(report.report_date)}
            </p>
            <p className="text-sm text-gray-600">
              {driver_name ?? "Autista"} ·{" "}
              {vehicle_plate ?? "Mezzo non indicato"}
              {/* La tipologia è nota solo se la targa corrisponde a un
                  mezzo in anagrafica */}
              {vehicle && ` (${VEHICLE_TYPE_LABELS[vehicle.vehicle_type]})`}
            </p>
            {(() => {
              const trailerPlates = Array.from(
                new Set(
                  routes
                    .map((r) => r.trailer_plate)
                    .filter((p): p is string => !!p)
                )
              );
              return trailerPlates.length > 0 ? (
                <p className="text-sm text-gray-600">
                  Semirimorchi: {trailerPlates.join(", ")}
                </p>
              ) : null;
            })()}
          </div>
          <StatusBadge status={report.status} />
        </div>
        {report.status === "rejected" && report.rejection_reason && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <strong>Motivo del rifiuto:</strong> {report.rejection_reason}
          </div>
        )}
      </Card>

      <Card title="Km e orari">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <DetailRow label="Km partenza" value={formatNumber(report.start_km)} />
          <DetailRow label="Km arrivo" value={formatNumber(report.end_km)} />
          <DetailRow label="Km totali" value={formatNumber(report.total_km)} />
          <DetailRow
            label="Mattino"
            value={`${formatTime(report.morning_start)} / ${formatTime(report.morning_end)}`}
          />
          <DetailRow
            label="Pomeriggio"
            value={`${formatTime(report.afternoon_start)} / ${formatTime(report.afternoon_end)}`}
          />
          {/* Calcolate dagli orari, non inserite dall'autista */}
          <DetailRow label="Ore lavorate" value={formatHours(hours?.worked)} />
          <DetailRow
            label="Ore ordinarie"
            value={formatHours(hours?.normal)}
          />
          <DetailRow
            label="Ore straordinarie"
            value={formatHours(hours?.overtime)}
          />
          <DetailRow
            label="Trasferta"
            value={
              report.transfer_flag
                ? `Sì${report.transfer_location ? ` · ${report.transfer_location}` : ""}`
                : "No"
            }
          />
        </dl>
      </Card>

      <Card title={`Tratte (${routes.length})`}>
        {routes.length === 0 ? (
          <p className="text-sm text-gray-500">Nessuna tratta inserita</p>
        ) : (
          <ol className="space-y-2">
            {routes.map((route) => (
              <li
                key={route.id}
                className="rounded-lg bg-gray-50 p-3 text-sm text-gray-800"
              >
                <p className="font-medium">
                  {route.departure_place} → {route.arrival_place}
                </p>
                {route.trailer_plate && (
                  <p className="text-gray-500">
                    Semirimorchio: {route.trailer_plate}
                  </p>
                )}
                {(route.customer || route.job_reference) && (
                  <p className="text-gray-500">
                    {[
                      route.customer && `Cliente: ${route.customer}`,
                      route.job_reference && `Commessa: ${route.job_reference}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {route.notes && <p className="text-gray-500">{route.notes}</p>}
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card title="Checklist pre-start">
        {checklist.length === 0 ? (
          <p className="text-sm text-gray-500">Checklist non compilata</p>
        ) : (
          <ul className="space-y-2">
            {checklist.map((item) => (
              <li key={item.id} className="text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-700">{item.label}</span>
                  <ChecklistStatusBadge status={item.status} />
                </div>
                {item.note && (
                  <p className="mt-1 rounded bg-red-50 p-2 text-red-800">
                    {item.note}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {report.driver_notes && (
        <Card title="Note autista">
          <p className="whitespace-pre-wrap text-sm text-gray-700">
            {report.driver_notes}
          </p>
        </Card>
      )}

      {report.office_notes && (
        <Card title="Note ufficio">
          <p className="whitespace-pre-wrap text-sm text-gray-700">
            {report.office_notes}
          </p>
        </Card>
      )}

      {officeView && report.approved_at && (
        <Card title="Approvazione">
          <p className="text-sm text-gray-700">
            Approvato da {approver_name ?? "—"} il{" "}
            {formatDateTime(report.approved_at)}
          </p>
        </Card>
      )}

      <Card title="Storico stati">
        {history.length === 0 ? (
          <p className="text-sm text-gray-500">Nessun cambio di stato</p>
        ) : (
          <ol className="space-y-2 text-sm">
            {history.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-0.5">
                <span className="font-medium text-gray-800">
                  {entry.old_status
                    ? `${REPORT_STATUS_LABELS[entry.old_status as ReportStatus] ?? entry.old_status} → `
                    : ""}
                  {REPORT_STATUS_LABELS[entry.new_status as ReportStatus] ??
                    entry.new_status}
                </span>
                <span className="text-gray-500">
                  {formatDateTime(entry.created_at)}
                  {entry.actor_name ? ` · ${entry.actor_name}` : ""}
                  {entry.note ? ` · ${entry.note}` : ""}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right font-medium text-gray-900">{value}</dd>
    </>
  );
}
