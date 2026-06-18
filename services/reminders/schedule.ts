import { type ReminderChannel, type ReminderTone } from "@/lib/generated/prisma/client";

/** Représentation légère d'une étape de scénario (sans dépendance DB). */
export interface StepLite {
  id: string;
  order: number;
  offsetDays: number;
  channel: ReminderChannel;
  tone: ReminderTone;
  label: string;
  templateKey: string;
  isStrongAction: boolean;
}

export interface NextReminder {
  step: StepLite;
  /** Date théorique d'envoi = échéance + offsetDays. */
  scheduledFor: Date;
  /** true si la date d'envoi est atteinte (relance due). */
  dueNow: boolean;
}

/** Ajoute `days` jours à une date (sans muter l'original). */
export function addDays(date: Date, days: number): Date {
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

/**
 * Détermine la prochaine étape de relance à traiter.
 *
 * Renvoie la première étape (par ordre) non encore « consommée » (déjà
 * exécutée, en attente de validation ou ignorée). Fonction PURE.
 */
export function computeNextReminderStep(params: {
  dueDate: Date;
  now: Date;
  steps: StepLite[];
  consumedStepIds: Set<string>;
}): NextReminder | null {
  const ordered = [...params.steps].sort((a, b) => a.order - b.order);

  for (const step of ordered) {
    if (params.consumedStepIds.has(step.id)) continue;
    const scheduledFor = addDays(params.dueDate, step.offsetDays);
    return {
      step,
      scheduledFor,
      dueNow: scheduledFor.getTime() <= params.now.getTime(),
    };
  }

  return null;
}
