import {
  type PrismaClient,
  type DebtorCompany,
  ReminderChannel,
  ReminderEventStatus,
  InvoiceStatus,
  HumanValidationStatus,
  ActivityActorType,
} from "@/lib/generated/prisma/client";
import { getSender, type ChannelKind } from "@/server/channels";
import { decideReminderAction, type HoldReason, RELANCABLE_STATUSES } from "./rules";
import { computeNextReminderStep, addDays, type StepLite, type NextReminder } from "./schedule";
import { buildReminderContent } from "./templates";

type DebtorContact = Pick<DebtorCompany, "name" | "email" | "phone" | "addressLine" | "postalCode" | "city">;

export interface InvoiceForReminder {
  id: string;
  organizationId: string;
  reference: string;
  amountCents: number;
  currency: string;
  dueDate: Date;
  status: InvoiceStatus;
  isSensitive: boolean;
  requiresHumanValidation: boolean;
  humanValidationStatus: HumanValidationStatus;
  channelsMode: string;
  debtor: DebtorContact;
  /** Sensibilité effective : facture sensible OU compte débiteur bloquant. */
  effectiveSensitive: boolean;
}

function dueDateIso(invoice: InvoiceForReminder): string {
  return invoice.dueDate.toISOString().slice(0, 10);
}

/** Résout le destinataire selon le canal. null si contact manquant. */
function resolveRecipient(channel: ChannelKind, debtor: DebtorContact): string | null {
  if (channel === ReminderChannel.email) return debtor.email ?? null;
  if (channel === ReminderChannel.sms) return debtor.phone ?? null;
  // LRAR : adresse postale.
  if (!debtor.addressLine) return null;
  return [debtor.addressLine, debtor.postalCode, debtor.city].filter(Boolean).join(", ");
}

/** Charge le scénario de relance actif (par défaut en priorité) avec ses étapes. */
export async function loadActiveScenario(prisma: PrismaClient, organizationId: string) {
  return prisma.reminderScenario.findFirst({
    where: { organizationId, isActive: true },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    include: { steps: { orderBy: { order: "asc" } } },
  });
}

function toStepLite(step: {
  id: string;
  order: number;
  offsetDays: number;
  channel: ReminderChannel;
  tone: StepLite["tone"];
  label: string;
  templateKey: string;
  isStrongAction: boolean;
}): StepLite {
  return {
    id: step.id,
    order: step.order,
    offsetDays: step.offsetDays,
    channel: step.channel,
    tone: step.tone,
    label: step.label,
    templateKey: step.templateKey,
    isStrongAction: step.isStrongAction,
  };
}

/**
 * Service `calculateNextReminder(invoice)` — calcule la prochaine relance due
 * pour une facture, à partir du scénario actif et de l'historique.
 */
export async function calculateNextReminder(
  prisma: PrismaClient,
  invoiceId: string,
  now: Date = new Date(),
): Promise<NextReminder | null> {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      organizationId: true,
      dueDate: true,
      reminderEvents: { select: { stepId: true, status: true } },
    },
  });
  if (!invoice) return null;

  const scenario = await loadActiveScenario(prisma, invoice.organizationId);
  if (!scenario || scenario.steps.length === 0) return null;

  const consumedStepIds = new Set(
    invoice.reminderEvents
      .filter(
        (e) =>
          e.stepId !== null &&
          e.status !== ReminderEventStatus.failed &&
          e.status !== ReminderEventStatus.cancelled,
      )
      .map((e) => e.stepId as string),
  );

  return computeNextReminderStep({
    dueDate: invoice.dueDate,
    now,
    steps: scenario.steps.map(toStepLite),
    consumedStepIds,
  });
}

export interface ExecuteOptions {
  scenarioId?: string | null;
  scheduledFor?: Date;
  now?: Date;
  actorUserId?: string | null;
}

/**
 * Service `executeReminderStep(invoice, step)` — applique les règles et crée
 * TOUJOURS un ReminderEvent (envoyé simulé, en attente de validation, ou ignoré).
 */
export async function executeReminderStep(
  prisma: PrismaClient,
  invoice: InvoiceForReminder,
  step: StepLite,
  options: ExecuteOptions = {},
) {
  const scheduledFor = options.scheduledFor ?? addDays(invoice.dueDate, step.offsetDays);
  const channel = step.channel as ChannelKind;
  const sandbox = invoice.channelsMode !== "live";

  const decision = decideReminderAction({
    amountCents: invoice.amountCents,
    isSensitive: invoice.effectiveSensitive,
    status: invoice.status,
    humanValidationStatus: invoice.humanValidationStatus,
    stepIsStrongAction: step.isStrongAction,
  });

  const content = buildReminderContent(step, {
    debtorName: invoice.debtor.name,
    invoiceReference: invoice.reference,
    amountCents: invoice.amountCents,
    currency: invoice.currency,
    dueDateIso: dueDateIso(invoice),
  });
  const recipient = resolveRecipient(channel, invoice.debtor);

  // --- SKIP : facture non relançable ---
  if (decision.kind === "skip") {
    return prisma.reminderEvent.create({
      data: {
        organizationId: invoice.organizationId,
        invoiceId: invoice.id,
        scenarioId: options.scenarioId ?? null,
        stepId: step.id,
        channel: step.channel,
        tone: step.tone,
        status: ReminderEventStatus.skipped,
        scheduledFor,
        skipReason: decision.reason,
      },
    });
  }

  // --- HOLD : passage en validation humaine ---
  if (decision.kind === "hold") {
    const event = await prisma.reminderEvent.create({
      data: {
        organizationId: invoice.organizationId,
        invoiceId: invoice.id,
        scenarioId: options.scenarioId ?? null,
        stepId: step.id,
        channel: step.channel,
        tone: step.tone,
        status: ReminderEventStatus.awaiting_validation,
        scheduledFor,
        skipReason: decision.reason,
        payloadPreview: { to: recipient, subject: content.subject, body: content.body },
      },
    });
    await markInvoiceInReminder(prisma, invoice, decision.reason);
    await logActivity(prisma, invoice, event.id, "REMINDER_HELD", {
      reason: decision.reason,
      channel,
    });
    return event;
  }

  // --- SEND : envoi simulé via le canal mocké ---
  if (!recipient) {
    return prisma.reminderEvent.create({
      data: {
        organizationId: invoice.organizationId,
        invoiceId: invoice.id,
        scenarioId: options.scenarioId ?? null,
        stepId: step.id,
        channel: step.channel,
        tone: step.tone,
        status: ReminderEventStatus.failed,
        scheduledFor,
        skipReason: "MISSING_CONTACT",
      },
    });
  }

  const delivery = await getSender(channel).send(
    {
      to: recipient,
      subject: content.subject,
      body: content.body,
      templateKey: step.templateKey,
      invoiceReference: invoice.reference,
    },
    { sandbox },
  );

  const event = await prisma.reminderEvent.create({
    data: {
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
      scenarioId: options.scenarioId ?? null,
      stepId: step.id,
      channel: step.channel,
      tone: step.tone,
      status: ReminderEventStatus.sent,
      scheduledFor,
      sentAt: delivery.sentAt,
      simulated: delivery.simulated,
      providerRef: delivery.providerRef,
      payloadPreview: { to: recipient, subject: content.subject, body: content.body },
    },
  });
  await markInvoiceInReminder(prisma, invoice, null);
  await logActivity(prisma, invoice, event.id, "REMINDER_SENT", {
    channel,
    simulated: delivery.simulated,
  });
  return event;
}

/** Passe la facture en `in_reminder` et marque la validation requise si seuil. */
async function markInvoiceInReminder(
  prisma: PrismaClient,
  invoice: InvoiceForReminder,
  holdReason: HoldReason | null,
) {
  const data: Record<string, unknown> = {};
  if (invoice.status === InvoiceStatus.pending || invoice.status === InvoiceStatus.overdue) {
    data.status = InvoiceStatus.in_reminder;
  }
  if (
    holdReason === "AMOUNT_THRESHOLD" &&
    invoice.humanValidationStatus === HumanValidationStatus.not_required
  ) {
    data.requiresHumanValidation = true;
    data.humanValidationStatus = HumanValidationStatus.pending;
  }
  if (Object.keys(data).length > 0) {
    await prisma.invoice.update({ where: { id: invoice.id }, data });
  }
}

async function logActivity(
  prisma: PrismaClient,
  invoice: InvoiceForReminder,
  eventId: string,
  action: string,
  metadata: Record<string, unknown>,
) {
  await prisma.activityLog.create({
    data: {
      organizationId: invoice.organizationId,
      actorType: ActivityActorType.system,
      entityType: "REMINDER",
      entityId: eventId,
      action,
      metadata: { invoiceReference: invoice.reference, ...metadata },
    },
  });
}

export interface RunSummary {
  invoicesScanned: number;
  sent: number;
  held: number;
  skipped: number;
  failed: number;
  noAction: number;
}

/**
 * Moteur manuel : parcourt les factures relançables échues, calcule la
 * prochaine étape due et l'exécute. Aucun envoi réel (sandbox).
 */
export async function runDueReminders(
  prisma: PrismaClient,
  organizationId: string,
  now: Date = new Date(),
): Promise<RunSummary> {
  const summary: RunSummary = { invoicesScanned: 0, sent: 0, held: 0, skipped: 0, failed: 0, noAction: 0 };

  const scenario = await loadActiveScenario(prisma, organizationId);
  if (!scenario || scenario.steps.length === 0) return summary;
  const steps = scenario.steps.map(toStepLite);

  const invoices = await prisma.invoice.findMany({
    where: {
      organizationId,
      status: { in: RELANCABLE_STATUSES },
      dueDate: { lte: now },
    },
    include: {
      debtorCompany: { include: { sensitiveAccount: true } },
      organization: { select: { channelsMode: true } },
      reminderEvents: { select: { stepId: true, status: true } },
    },
  });

  for (const inv of invoices) {
    summary.invoicesScanned += 1;

    const consumedStepIds = new Set(
      inv.reminderEvents
        .filter(
          (e) =>
            e.stepId !== null &&
            e.status !== ReminderEventStatus.failed &&
            e.status !== ReminderEventStatus.cancelled,
        )
        .map((e) => e.stepId as string),
    );

    const next = computeNextReminderStep({ dueDate: inv.dueDate, now, steps, consumedStepIds });
    if (!next || !next.dueNow) {
      summary.noAction += 1;
      continue;
    }

    const sensitiveAccount = inv.debtorCompany.sensitiveAccount;
    const effectiveSensitive =
      inv.isSensitive || (sensitiveAccount != null && sensitiveAccount.level !== "monitored");

    const invoice: InvoiceForReminder = {
      id: inv.id,
      organizationId: inv.organizationId,
      reference: inv.reference,
      amountCents: inv.amountCents,
      currency: inv.currency,
      dueDate: inv.dueDate,
      status: inv.status,
      isSensitive: inv.isSensitive,
      requiresHumanValidation: inv.requiresHumanValidation,
      humanValidationStatus: inv.humanValidationStatus,
      channelsMode: inv.organization.channelsMode,
      debtor: inv.debtorCompany,
      effectiveSensitive,
    };

    const event = await executeReminderStep(prisma, invoice, next.step, {
      scenarioId: scenario.id,
      scheduledFor: next.scheduledFor,
      now,
    });

    switch (event.status) {
      case ReminderEventStatus.sent:
        summary.sent += 1;
        break;
      case ReminderEventStatus.awaiting_validation:
        summary.held += 1;
        break;
      case ReminderEventStatus.skipped:
        summary.skipped += 1;
        break;
      case ReminderEventStatus.failed:
        summary.failed += 1;
        break;
      default:
        summary.noAction += 1;
    }
  }

  return summary;
}

export interface ValidateResult {
  ok: boolean;
  message: string;
}

/**
 * Valide manuellement une relance en attente (bouton « Valider la relance »).
 * Émet le message (simulé) et lève l'éventuel blocage de validation humaine.
 */
export async function validateReminderEvent(
  prisma: PrismaClient,
  eventId: string,
  organizationId: string,
  actorUserId: string | null = null,
): Promise<ValidateResult> {
  const event = await prisma.reminderEvent.findUnique({
    where: { id: eventId },
    include: {
      invoice: {
        include: {
          debtorCompany: true,
          organization: { select: { channelsMode: true } },
        },
      },
      step: true,
    },
  });

  // Cloisonnement multi-tenant : on n'agit que sur une relance de SON organisation.
  if (!event || event.organizationId !== organizationId) {
    return { ok: false, message: "Relance introuvable." };
  }
  if (event.status !== ReminderEventStatus.awaiting_validation) {
    return { ok: false, message: "Cette relance n'est pas en attente de validation." };
  }

  const inv = event.invoice;
  const channel = event.channel as ChannelKind;
  const sandbox = inv.organization.channelsMode !== "live";
  const recipient = resolveRecipient(channel, inv.debtorCompany);
  if (!recipient) {
    await prisma.reminderEvent.update({
      where: { id: event.id },
      data: { status: ReminderEventStatus.failed, skipReason: "MISSING_CONTACT" },
    });
    return { ok: false, message: "Contact du débiteur manquant pour ce canal." };
  }

  const content = buildReminderContent(
    {
      id: event.stepId ?? "",
      order: event.step?.order ?? 0,
      offsetDays: event.step?.offsetDays ?? 0,
      channel: event.channel,
      tone: event.tone ?? event.step?.tone ?? "neutral",
      label: event.step?.label ?? "",
      templateKey: event.step?.templateKey ?? "",
      isStrongAction: event.step?.isStrongAction ?? false,
    },
    {
      debtorName: inv.debtorCompany.name,
      invoiceReference: inv.reference,
      amountCents: inv.amountCents,
      currency: inv.currency,
      dueDateIso: inv.dueDate.toISOString().slice(0, 10),
    },
  );

  const delivery = await getSender(channel).send(
    {
      to: recipient,
      subject: content.subject,
      body: content.body,
      templateKey: event.step?.templateKey ?? "",
      invoiceReference: inv.reference,
    },
    { sandbox },
  );

  await prisma.reminderEvent.update({
    where: { id: event.id },
    data: {
      status: ReminderEventStatus.sent,
      sentAt: delivery.sentAt,
      simulated: delivery.simulated,
      providerRef: delivery.providerRef,
      skipReason: null,
      payloadPreview: { to: recipient, subject: content.subject, body: content.body },
    },
  });

  // Lève le blocage de validation humaine si la relance était bloquée par le seuil.
  const invoiceData: Record<string, unknown> = {};
  if (inv.status === InvoiceStatus.pending || inv.status === InvoiceStatus.overdue) {
    invoiceData.status = InvoiceStatus.in_reminder;
  }
  if (event.skipReason === "AMOUNT_THRESHOLD" || inv.requiresHumanValidation) {
    invoiceData.humanValidationStatus = HumanValidationStatus.approved;
    invoiceData.strongActionApprovedAt = new Date();
    invoiceData.strongActionApprovedById = actorUserId;
  }
  if (Object.keys(invoiceData).length > 0) {
    await prisma.invoice.update({ where: { id: inv.id }, data: invoiceData });
  }

  await prisma.activityLog.create({
    data: {
      organizationId: inv.organizationId,
      actorType: actorUserId ? ActivityActorType.user : ActivityActorType.system,
      actorUserId,
      entityType: "REMINDER",
      entityId: event.id,
      action: "REMINDER_VALIDATED",
      metadata: { invoiceReference: inv.reference, channel },
    },
  });

  return { ok: true, message: "Relance validée et envoyée (simulée)." };
}
