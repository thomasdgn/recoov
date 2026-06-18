import { InvoiceStatus, HumanValidationStatus } from "@/lib/generated/prisma/client";
import { STRONG_ACTION_THRESHOLD_CENTS } from "@/lib/constants";

/** Statuts de facture pour lesquels une relance est pertinente. */
export const RELANCABLE_STATUSES: InvoiceStatus[] = [
  InvoiceStatus.pending,
  InvoiceStatus.overdue,
  InvoiceStatus.in_reminder,
  InvoiceStatus.escalated,
];

/** Statuts considérés comme impayés / en cours de recouvrement (encours). */
export const UNPAID_STATUSES: InvoiceStatus[] = [
  ...RELANCABLE_STATUSES,
  InvoiceStatus.disputed,
];

export type HoldReason = "INVOICE_SENSITIVE" | "AMOUNT_THRESHOLD";

export type ReminderDecision =
  | { kind: "send" }
  | { kind: "hold"; reason: HoldReason }
  | { kind: "skip"; reason: "INVOICE_NOT_RELANCABLE" };

export interface DecisionInput {
  amountCents: number;
  /** Facture sensible (flag facture) OU débiteur en compte sensible bloquant. */
  isSensitive: boolean;
  status: InvoiceStatus;
  humanValidationStatus: HumanValidationStatus;
  /** L'étape est-elle une « relance forte » (ex. LRAR) ? */
  stepIsStrongAction: boolean;
}

/**
 * Décide de l'action à appliquer pour une étape de relance donnée.
 *
 * Règles MVP, par ordre de priorité :
 *  1. Facture non relançable (payée, litige, archivée…) → skip.
 *  2. Facture sensible → aucune relance auto, passage en validation humaine.
 *  3. Relance forte sur facture > 10 000 € non encore approuvée → validation humaine.
 *  4. Sinon → envoi (simulé).
 *
 * Fonction PURE : aucune dépendance à la base ni aux canaux → testable directement.
 */
export function decideReminderAction(input: DecisionInput): ReminderDecision {
  if (!RELANCABLE_STATUSES.includes(input.status)) {
    return { kind: "skip", reason: "INVOICE_NOT_RELANCABLE" };
  }

  if (input.isSensitive) {
    return { kind: "hold", reason: "INVOICE_SENSITIVE" };
  }

  const exceedsThreshold = input.amountCents > STRONG_ACTION_THRESHOLD_CENTS;
  const alreadyApproved = input.humanValidationStatus === HumanValidationStatus.approved;
  if (input.stepIsStrongAction && exceedsThreshold && !alreadyApproved) {
    return { kind: "hold", reason: "AMOUNT_THRESHOLD" };
  }

  return { kind: "send" };
}
