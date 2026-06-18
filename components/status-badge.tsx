import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  INVOICE_STATUS_LABELS,
  REMINDER_STATUS_LABELS,
} from "@/lib/labels";

/** Couleur par statut de facture (classes Tailwind appliquées au badge). */
const INVOICE_STATUS_CLASS: Record<string, string> = {
  draft: "bg-zinc-100 text-zinc-700 border-transparent",
  pending: "bg-blue-100 text-blue-800 border-transparent",
  overdue: "bg-amber-100 text-amber-800 border-transparent",
  in_reminder: "bg-orange-100 text-orange-800 border-transparent",
  disputed: "bg-purple-100 text-purple-800 border-transparent",
  paid: "bg-emerald-100 text-emerald-800 border-transparent",
  escalated: "bg-red-100 text-red-800 border-transparent",
  archived: "bg-zinc-100 text-zinc-500 border-transparent",
};

export function InvoiceStatusBadge({ status }: { status: string }) {
  return (
    <Badge className={cn("font-medium", INVOICE_STATUS_CLASS[status] ?? "")} variant="secondary">
      {INVOICE_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}

const REMINDER_STATUS_CLASS: Record<string, string> = {
  scheduled: "bg-blue-100 text-blue-800 border-transparent",
  simulated: "bg-zinc-100 text-zinc-700 border-transparent",
  sent: "bg-emerald-100 text-emerald-800 border-transparent",
  failed: "bg-red-100 text-red-800 border-transparent",
  skipped: "bg-zinc-100 text-zinc-500 border-transparent",
  cancelled: "bg-zinc-100 text-zinc-500 border-transparent",
  awaiting_validation: "bg-amber-100 text-amber-800 border-transparent",
};

export function ReminderStatusBadge({ status }: { status: string }) {
  return (
    <Badge className={cn("font-medium", REMINDER_STATUS_CLASS[status] ?? "")} variant="secondary">
      {REMINDER_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}
