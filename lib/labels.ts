/** Libellés FR pour l'affichage des enums et raisons. */

export const INVOICE_STATUS_LABELS: Record<string, string> = {
  draft: "Brouillon",
  pending: "En attente",
  overdue: "En retard",
  in_reminder: "En relance",
  disputed: "Litige",
  paid: "Payée",
  escalated: "Escaladée",
  archived: "Archivée",
};

export const CHANNEL_LABELS: Record<string, string> = {
  email: "Email",
  sms: "SMS",
  lrar: "LRAR",
};

export const REMINDER_STATUS_LABELS: Record<string, string> = {
  scheduled: "Planifiée",
  simulated: "Simulée",
  sent: "Envoyée (simulée)",
  failed: "Échec",
  skipped: "Ignorée",
  cancelled: "Annulée",
  awaiting_validation: "À valider",
};

export const HOLD_REASON_LABELS: Record<string, string> = {
  INVOICE_SENSITIVE: "Compte / facture sensible",
  AMOUNT_THRESHOLD: "Relance forte > 10 000 € (LRAR / escalade)",
  MISSING_CONTACT: "Contact manquant",
  INVOICE_NOT_RELANCABLE: "Facture non relançable",
  INVOICE_PAID: "Facture payée",
};

export const SENSITIVE_LEVEL_LABELS: Record<string, string> = {
  monitored: "Surveillé",
  manual_validation: "Validation manuelle",
  blocked: "Bloqué",
};

export const HUMAN_VALIDATION_STATUS_LABELS: Record<string, string> = {
  not_required: "Non requis",
  pending: "En attente",
  approved: "Approuvée",
  rejected: "Rejetée",
};

export const ACTIVITY_ACTION_LABELS: Record<string, string> = {
  CSV_IMPORTED: "Import CSV",
  REMINDER_SENT: "Relance envoyée (simulée)",
  REMINDER_HELD: "Relance mise en validation",
  REMINDER_VALIDATED: "Relance validée",
  MARKED_SENSITIVE: "Compte marqué sensible",
};

/** Formate une date/heure en jj/mm/aaaa hh:mm (locale FR). */
export function formatDateTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

/** Formate une date en jj/mm/aaaa (locale FR). */
export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("fr-FR");
}
