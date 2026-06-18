import { ReminderChannel, ReminderTone } from "@/lib/generated/prisma/client";
import { formatCents, formatIsoDate } from "@/lib/format";
import { type StepLite } from "./schedule";

export interface ReminderContext {
  debtorName: string;
  invoiceReference: string;
  amountCents: number;
  currency: string;
  dueDateIso: string; // yyyy-mm-dd
}

export interface ReminderContent {
  subject: string;
  body: string;
}

/**
 * Construit le contenu (mock) d'une relance selon le canal et le ton.
 * Fonction PURE : utilisée pour l'aperçu et par les services mockés.
 */
export function buildReminderContent(step: StepLite, ctx: ReminderContext): ReminderContent {
  const amount = formatCents(ctx.amountCents, ctx.currency);
  const due = formatIsoDate(ctx.dueDateIso);
  const ref = ctx.invoiceReference;

  if (step.channel === ReminderChannel.sms) {
    return {
      subject: "",
      body: `Bonjour ${ctx.debtorName}, votre facture ${ref} de ${amount} (échéance ${due}) reste impayée. Merci de régulariser. — Recoov`,
    };
  }

  if (step.channel === ReminderChannel.lrar) {
    return {
      subject: `Mise en demeure — facture ${ref}`,
      body: [
        `Madame, Monsieur,`,
        ``,
        `Sauf erreur de notre part, la facture ${ref} d'un montant de ${amount}, échue le ${due}, demeure impayée.`,
        `Par la présente lettre recommandée avec accusé de réception, nous vous mettons en demeure de procéder à son règlement.`,
        ``,
        `À défaut, nous nous réservons le droit d'engager toute procédure de recouvrement.`,
      ].join("\n"),
    };
  }

  // Email : ton amiable ou ferme.
  const isFirm = step.tone === ReminderTone.firm || step.tone === ReminderTone.formal;
  return {
    subject: isFirm
      ? `Relance — facture ${ref} en retard`
      : `Rappel — facture ${ref}`,
    body: isFirm
      ? `Bonjour ${ctx.debtorName},\n\nMalgré nos précédents rappels, la facture ${ref} de ${amount} (échéance ${due}) reste impayée. Nous vous demandons de procéder à son règlement sous 8 jours.\n\nCordialement,\nRecoov`
      : `Bonjour ${ctx.debtorName},\n\nSauf erreur de notre part, la facture ${ref} de ${amount} arrivée à échéance le ${due} ne nous est pas encore parvenue. Il s'agit peut-être d'un simple oubli.\n\nMerci d'avance,\nRecoov`,
  };
}
