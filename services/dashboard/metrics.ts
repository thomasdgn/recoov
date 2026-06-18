import { InvoiceStatus } from "@/lib/generated/prisma/client";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import {
  loadActiveScenario,
  computeNextReminderStep,
  RELANCABLE_STATUSES,
  UNPAID_STATUSES,
} from "@/services/reminders";

export interface TopDebtor {
  id: string;
  name: string;
  outstandingCents: number;
}

export interface TimelineItem {
  id: string;
  action: string;
  entityType: string;
  createdAt: Date;
  metadata: unknown;
}

export interface DashboardData {
  overdueTotalCents: number;
  overdueCount: number;
  dsoDays: number;
  dueTodayCount: number;
  sensitiveBlockedCount: number;
  humanValidationCount: number;
  topDebtors: TopDebtor[];
  timeline: TimelineItem[];
}

/** Agrège tous les indicateurs du tableau de bord pour une organisation. */
export async function getDashboardData(
  prisma: PrismaClient,
  organizationId: string,
  now: Date = new Date(),
): Promise<DashboardData> {
  const yearAgo = new Date(now.getTime());
  yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1);

  const [
    overdueAgg,
    receivablesAgg,
    revenueAgg,
    sensitiveBlockedCount,
    humanValidationCount,
    grouped,
    timeline,
  ] = await Promise.all([
    // Factures en retard (échéance dépassée, non soldées).
    prisma.invoice.aggregate({
      where: { organizationId, status: { in: RELANCABLE_STATUSES }, dueDate: { lt: now } },
      _sum: { amountCents: true, paidCents: true },
      _count: true,
    }),
    // Encours clients total (créances impayées) — numérateur du DSO.
    prisma.invoice.aggregate({
      where: { organizationId, status: { in: UNPAID_STATUSES } },
      _sum: { amountCents: true, paidCents: true },
    }),
    // Chiffre d'affaires TTC sur 365 jours — dénominateur du DSO.
    prisma.invoice.aggregate({
      where: { organizationId, status: { not: InvoiceStatus.draft }, issueDate: { gte: yearAgo } },
      _sum: { amountCents: true },
    }),
    prisma.invoice.count({
      where: { organizationId, isSensitive: true, status: { in: RELANCABLE_STATUSES } },
    }),
    prisma.invoice.count({
      where: { organizationId, humanValidationStatus: "pending" },
    }),
    prisma.invoice.groupBy({
      by: ["debtorCompanyId"],
      where: { organizationId, status: { in: UNPAID_STATUSES } },
      _sum: { amountCents: true, paidCents: true },
    }),
    prisma.activityLog.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const overdueTotalCents =
    (overdueAgg._sum.amountCents ?? 0) - (overdueAgg._sum.paidCents ?? 0);

  // DSO simplifié = (encours clients / CA TTC sur 365j) × 365.
  const receivables = (receivablesAgg._sum.amountCents ?? 0) - (receivablesAgg._sum.paidCents ?? 0);
  const revenue = revenueAgg._sum.amountCents ?? 0;
  const dsoDays = revenue > 0 ? Math.round((receivables / revenue) * 365) : 0;

  // Top 5 débiteurs par encours.
  const outstandingByDebtor = grouped
    .map((g) => ({
      id: g.debtorCompanyId,
      outstandingCents: (g._sum.amountCents ?? 0) - (g._sum.paidCents ?? 0),
    }))
    .filter((d) => d.outstandingCents > 0)
    .sort((a, b) => b.outstandingCents - a.outstandingCents)
    .slice(0, 5);

  const debtors = await prisma.debtorCompany.findMany({
    where: { id: { in: outstandingByDebtor.map((d) => d.id) } },
    select: { id: true, name: true },
  });
  const debtorName = new Map(debtors.map((d) => [d.id, d.name]));
  const topDebtors: TopDebtor[] = outstandingByDebtor.map((d) => ({
    id: d.id,
    name: debtorName.get(d.id) ?? "—",
    outstandingCents: d.outstandingCents,
  }));

  // Factures à relancer aujourd'hui (prochaine étape due).
  const dueTodayCount = await countDueToday(prisma, organizationId, now);

  return {
    overdueTotalCents,
    overdueCount: overdueAgg._count,
    dsoDays,
    dueTodayCount,
    sensitiveBlockedCount,
    humanValidationCount,
    topDebtors,
    timeline: timeline.map((t) => ({
      id: t.id,
      action: t.action,
      entityType: t.entityType,
      createdAt: t.createdAt,
      metadata: t.metadata,
    })),
  };
}

/** Compte les factures dont la prochaine relance est due maintenant. */
async function countDueToday(prisma: PrismaClient, organizationId: string, now: Date): Promise<number> {
  const scenario = await loadActiveScenario(prisma, organizationId);
  if (!scenario || scenario.steps.length === 0) return 0;

  const invoices = await prisma.invoice.findMany({
    where: { organizationId, status: { in: RELANCABLE_STATUSES }, dueDate: { lte: now } },
    select: { dueDate: true, reminderEvents: { select: { stepId: true, status: true } } },
  });

  let count = 0;
  for (const inv of invoices) {
    const consumedStepIds = new Set(
      inv.reminderEvents
        .filter((e) => e.stepId !== null && e.status !== "failed" && e.status !== "cancelled")
        .map((e) => e.stepId as string),
    );
    const next = computeNextReminderStep({
      dueDate: inv.dueDate,
      now,
      steps: scenario.steps,
      consumedStepIds,
    });
    if (next?.dueNow) count += 1;
  }
  return count;
}
