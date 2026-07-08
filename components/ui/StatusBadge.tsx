import { Badge } from "@/components/ui/Badge";
import type { ChecklistStatus, ReportStatus } from "@/types/database.types";

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  draft: "Bozza",
  submitted: "Inviato",
  approved: "Approvato",
  rejected: "Respinto",
};

const statusColors: Record<
  ReportStatus,
  "gray" | "blue" | "green" | "red"
> = {
  draft: "gray",
  submitted: "blue",
  approved: "green",
  rejected: "red",
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  return (
    <Badge color={statusColors[status]}>{REPORT_STATUS_LABELS[status]}</Badge>
  );
}

export const CHECKLIST_STATUS_LABELS: Record<ChecklistStatus, string> = {
  ok: "OK",
  not_ok: "Non OK",
  na: "N/A",
};

export function ChecklistStatusBadge({ status }: { status: ChecklistStatus }) {
  const colors: Record<ChecklistStatus, "green" | "red" | "gray"> = {
    ok: "green",
    not_ok: "red",
    na: "gray",
  };
  return <Badge color={colors[status]}>{CHECKLIST_STATUS_LABELS[status]}</Badge>;
}
