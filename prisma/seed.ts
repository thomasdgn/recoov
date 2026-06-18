import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  PrismaClient,
  InvoiceStatus,
  ReminderChannel,
  ReminderTone,
  ReminderEventStatus,
  CsvImportStatus,
  SensitiveAccountLevel,
  PaymentPromiseStatus,
  HumanValidationStatus,
  UserRole,
  ActivityActorType,
} from "../lib/generated/prisma/client";

/**
 * Seed Recoov Demo.
 *
 * Idempotent : on supprime l'organisation de démo (cascade) puis on la recrée.
 * AUCUN envoi réel — les événements de relance sont marqués `simulated`.
 */

const DEMO_ORG_ID = "demo-org";
const STRONG_ACTION_THRESHOLD_CENTS = 1_000_000; // 10 000 € : seuil de validation humaine

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

/** Date à J +/- `days` à partir d'aujourd'hui (à minuit). */
function dayOffset(days: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
}

async function main() {
  // --- Reset idempotent ---
  await prisma.organization.deleteMany({ where: { id: DEMO_ORG_ID } });

  // --- Organisation ---
  const org = await prisma.organization.create({
    data: {
      id: DEMO_ORG_ID,
      name: "Métallerie Dupont (démo)",
      siren: "900123456",
      dsoTargetDays: 45,
      channelsMode: "sandbox",
    },
  });

  // --- Utilisateur propriétaire ---
  const owner = await prisma.user.create({
    data: {
      organizationId: org.id,
      email: "dirigeant@recoov-demo.fr",
      name: "Camille Dupont",
      role: UserRole.owner,
    },
  });

  // --- Débiteurs ---
  const debtorA = await prisma.debtorCompany.create({
    data: {
      organizationId: org.id,
      name: "Atelier Martin SARL",
      siret: "12345678900012",
      email: "compta@atelier-martin.fr",
      phone: "+33123456789",
      addressLine: "12 rue des Lilas",
      postalCode: "75011",
      city: "Paris",
    },
  });

  const debtorB = await prisma.debtorCompany.create({
    data: {
      organizationId: org.id,
      name: "Charpentes Petit & Fils",
      siret: "44455566600025",
      email: "compta@charpentes-petit.fr",
      phone: "+33198765432",
      addressLine: "5 zone artisanale des Chênes",
      postalCode: "69200",
      city: "Vénissieux",
    },
  });

  const debtorC = await prisma.debtorCompany.create({
    data: {
      organizationId: org.id,
      name: "Construction Garnier SAS",
      siret: "77788899900038",
      email: "finance@garnier-btp.fr",
      phone: "+33156789012",
      addressLine: "30 boulevard Industriel",
      postalCode: "33000",
      city: "Bordeaux",
    },
  });

  // --- Compte sensible : Construction Garnier (gros client à protéger) ---
  await prisma.sensitiveAccount.create({
    data: {
      organizationId: org.id,
      debtorCompanyId: debtorC.id,
      level: SensitiveAccountLevel.manual_validation,
      reason: "Client stratégique : relances soumises à validation manuelle.",
      createdById: owner.id,
    },
  });

  // --- Import CSV de démo (déjà traité) ---
  const csvImport = await prisma.csvImport.create({
    data: {
      organizationId: org.id,
      createdById: owner.id,
      filename: "factures_2026.csv",
      status: CsvImportStatus.completed,
      totalRows: 10,
      importedRows: 10,
      errorRows: 0,
      completedAt: new Date(),
    },
  });

  // --- Factures (10, statuts et échéances variés) ---
  type InvoiceSeed = {
    reference: string;
    debtorId: string;
    amountCents: number;
    paidCents?: number;
    issueOffset: number;
    dueOffset: number;
    status: InvoiceStatus;
    isSensitive?: boolean;
  };

  const invoiceSeeds: InvoiceSeed[] = [
    { reference: "INV-2026-001", debtorId: debtorA.id, amountCents: 120_000, issueOffset: -40, dueOffset: -10, status: InvoiceStatus.overdue },
    { reference: "INV-2026-002", debtorId: debtorA.id, amountCents: 350_000, issueOffset: -20, dueOffset: 10, status: InvoiceStatus.pending },
    { reference: "INV-2026-003", debtorId: debtorB.id, amountCents: 1_250_000, issueOffset: -60, dueOffset: -30, status: InvoiceStatus.overdue },
    { reference: "INV-2026-004", debtorId: debtorB.id, amountCents: 80_000, issueOffset: -35, dueOffset: -5, status: InvoiceStatus.in_reminder },
    { reference: "INV-2026-005", debtorId: debtorC.id, amountCents: 540_000, issueOffset: -80, dueOffset: -50, status: InvoiceStatus.escalated },
    { reference: "INV-2026-006", debtorId: debtorC.id, amountCents: 230_000, issueOffset: -10, dueOffset: 20, status: InvoiceStatus.pending },
    { reference: "INV-2026-007", debtorId: debtorA.id, amountCents: 99_000, issueOffset: -32, dueOffset: -2, status: InvoiceStatus.overdue },
    { reference: "INV-2026-008", debtorId: debtorB.id, amountCents: 450_000, paidCents: 450_000, issueOffset: -45, dueOffset: -15, status: InvoiceStatus.paid },
    { reference: "INV-2026-009", debtorId: debtorC.id, amountCents: 1_500_000, issueOffset: -38, dueOffset: -8, status: InvoiceStatus.in_reminder, isSensitive: true },
    { reference: "INV-2026-010", debtorId: debtorA.id, amountCents: 30_000, issueOffset: 0, dueOffset: 30, status: InvoiceStatus.draft },
  ];

  for (const s of invoiceSeeds) {
    // requiresHumanValidation = true uniquement pour les factures non sensibles > seuil.
    // Les factures sensibles sont bloquées par la règle de sensibilité AVANT le seuil montant :
    // le moteur ne pose jamais requiresHumanValidation sur elles.
    const requiresHumanValidation = s.amountCents > STRONG_ACTION_THRESHOLD_CENTS && !s.isSensitive;
    await prisma.invoice.create({
      data: {
        organizationId: org.id,
        debtorCompanyId: s.debtorId,
        csvImportId: csvImport.id,
        reference: s.reference,
        amountCents: s.amountCents,
        paidCents: s.paidCents ?? 0,
        issueDate: dayOffset(s.issueOffset),
        dueDate: dayOffset(s.dueOffset),
        status: s.status,
        isSensitive: s.isSensitive ?? false,
        requiresHumanValidation,
        // humanValidationStatus reste not_required jusqu'à ce qu'une étape forte soit
        // effectivement tentée par le moteur et bloquée (AMOUNT_THRESHOLD → pending).
        humanValidationStatus: HumanValidationStatus.not_required,
      },
    });
  }

  // --- Scénario standard de relance (4 paliers) ---
  const scenario = await prisma.reminderScenario.create({
    data: {
      organizationId: org.id,
      name: "Scénario standard",
      description: "Relance amiable progressive : J+1 email, J+8 SMS, J+15 email ferme, J+45 LRAR.",
      isActive: true,
      isDefault: true,
      steps: {
        create: [
          { order: 1, offsetDays: 1, channel: ReminderChannel.email, tone: ReminderTone.friendly, label: "Relance amiable J+1", templateKey: "reminder_email_friendly", isStrongAction: false },
          { order: 2, offsetDays: 8, channel: ReminderChannel.sms, tone: ReminderTone.neutral, label: "Relance SMS J+8", templateKey: "reminder_sms", isStrongAction: false },
          { order: 3, offsetDays: 15, channel: ReminderChannel.email, tone: ReminderTone.firm, label: "Relance ferme J+15", templateKey: "reminder_email_firm", isStrongAction: false },
          { order: 4, offsetDays: 45, channel: ReminderChannel.lrar, tone: ReminderTone.formal, label: "LRAR simulée J+45", templateKey: "reminder_lrar", isStrongAction: true },
        ],
      },
    },
    include: { steps: true },
  });
  const stepJ1 = scenario.steps.find((s) => s.order === 1)!;
  const stepJ45 = scenario.steps.find((s) => s.order === 4)!;

  // --- Relances historisées (toutes simulées) pour raconter une histoire ---
  const [invA, invB, invSensitive] = await Promise.all([
    prisma.invoice.findFirstOrThrow({ where: { organizationId: org.id, reference: "INV-2026-001" } }),
    prisma.invoice.findFirstOrThrow({ where: { organizationId: org.id, reference: "INV-2026-003" } }),
    prisma.invoice.findFirstOrThrow({ where: { organizationId: org.id, reference: "INV-2026-009" } }),
  ]);

  const plusOneDay = (d: Date) => new Date(d.getTime() + 24 * 60 * 60 * 1000);

  // Deux relances amiables J+1 envoyées (simulées) sur des factures non sensibles.
  for (const inv of [invA, invB]) {
    await prisma.reminderEvent.create({
      data: {
        organizationId: org.id,
        invoiceId: inv.id,
        scenarioId: scenario.id,
        stepId: stepJ1.id,
        channel: ReminderChannel.email,
        tone: ReminderTone.friendly,
        status: ReminderEventStatus.sent,
        scheduledFor: plusOneDay(inv.dueDate),
        sentAt: new Date(),
        simulated: true,
        providerRef: `mock-email-seed-${inv.reference}`,
        payloadPreview: { channel: "email", note: "Envoi simulé (sandbox)" },
      },
    });
    await prisma.invoice.update({ where: { id: inv.id }, data: { status: InvoiceStatus.in_reminder } });
    await prisma.activityLog.create({
      data: {
        organizationId: org.id,
        actorType: ActivityActorType.system,
        entityType: "REMINDER",
        entityId: inv.id,
        action: "REMINDER_SENT",
        metadata: { invoiceReference: inv.reference, channel: "email", simulated: true },
      },
    });
  }

  // LRAR J+45 bloquée pour INV-2026-003 (Petit & Fils, 12 500 €) :
  // relance forte au-dessus du seuil → démonstration que J+1 amiable passe (déjà envoyée)
  // mais la LRAR est bloquée en validation humaine.
  const lrarScheduledFor = new Date(invB.dueDate.getTime() + 45 * 24 * 60 * 60 * 1000);
  await prisma.reminderEvent.create({
    data: {
      organizationId: org.id,
      invoiceId: invB.id,
      scenarioId: scenario.id,
      stepId: stepJ45.id,
      channel: ReminderChannel.lrar,
      tone: ReminderTone.formal,
      status: ReminderEventStatus.awaiting_validation,
      scheduledFor: lrarScheduledFor,
      skipReason: "AMOUNT_THRESHOLD",
      payloadPreview: { channel: "lrar", note: "LRAR bloquée — validation humaine requise (seuil 10 000 €)" },
    },
  });
  await prisma.invoice.update({
    where: { id: invB.id },
    data: {
      requiresHumanValidation: true,
      humanValidationStatus: HumanValidationStatus.pending,
    },
  });
  await prisma.activityLog.create({
    data: {
      organizationId: org.id,
      actorType: ActivityActorType.system,
      entityType: "REMINDER",
      entityId: invB.id,
      action: "REMINDER_HELD",
      metadata: { invoiceReference: invB.reference, reason: "AMOUNT_THRESHOLD", channel: "lrar" },
    },
  });

  // Une relance bloquée en validation humaine : compte sensible (Garnier, 15 000 €).
  await prisma.reminderEvent.create({
    data: {
      organizationId: org.id,
      invoiceId: invSensitive.id,
      scenarioId: scenario.id,
      stepId: stepJ1.id,
      channel: ReminderChannel.email,
      tone: ReminderTone.friendly,
      status: ReminderEventStatus.awaiting_validation,
      scheduledFor: plusOneDay(invSensitive.dueDate),
      skipReason: "INVOICE_SENSITIVE",
      payloadPreview: { channel: "email", note: "En attente de validation humaine" },
    },
  });
  await prisma.activityLog.create({
    data: {
      organizationId: org.id,
      actorType: ActivityActorType.system,
      entityType: "REMINDER",
      entityId: invSensitive.id,
      action: "REMINDER_HELD",
      metadata: { invoiceReference: invSensitive.reference, reason: "INVOICE_SENSITIVE" },
    },
  });

  // --- Une promesse de paiement (démo) ---
  const overdueInvoice = await prisma.invoice.findFirst({
    where: { organizationId: org.id, reference: "INV-2026-001" },
  });
  if (overdueInvoice) {
    await prisma.paymentPromise.create({
      data: {
        organizationId: org.id,
        invoiceId: overdueInvoice.id,
        amountCents: overdueInvoice.amountCents,
        promisedDate: dayOffset(7),
        status: PaymentPromiseStatus.pending,
        note: "Le débiteur s'est engagé à régler sous 7 jours.",
      },
    });
  }

  // --- Journal d'activité (audit) ---
  await prisma.activityLog.create({
    data: {
      organizationId: org.id,
      actorType: ActivityActorType.user,
      actorUserId: owner.id,
      entityType: "IMPORT",
      entityId: csvImport.id,
      action: "CSV_IMPORTED",
      metadata: { filename: csvImport.filename, importedRows: csvImport.importedRows },
    },
  });

  console.log("✅ Seed terminé :");
  console.log(`   - 1 organisation (${org.name})`);
  console.log("   - 1 utilisateur, 3 débiteurs BTP/industriels (dont 1 compte sensible)");
  console.log("   - 10 factures (dont 2 > 10 000 € : 1 sensible Garnier, 1 avec LRAR bloquée Petit)");
  console.log("   - 1 scénario standard (J+1 email, J+8 SMS, J+15 email ferme, J+45 LRAR)");
  console.log("   - 2 relances amiables J+1 envoyées (simulées)");
  console.log("   - 2 relances en attente : LRAR Petit (seuil 10 000 €) + email Garnier (sensible)");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("❌ Échec du seed:", e);
    await prisma.$disconnect();
    process.exit(1);
  });
