import Link from "next/link";
import {
  AlertTriangle,
  Hash,
  Timer,
  CalendarClock,
  ShieldAlert,
  UserCheck,
  Activity,
  Building2,
} from "lucide-react";
import { prisma } from "@/server/db";
import { getCurrentOrgId } from "@/server/auth/context";
import { getDashboardData } from "@/services/dashboard/metrics";
import { formatCents } from "@/lib/format";
import { ACTIVITY_ACTION_LABELS, formatDateTime } from "@/lib/labels";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const orgId = await getCurrentOrgId();
  const data = await getDashboardData(prisma, orgId);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Tableau de bord"
        description="Vue d'ensemble de votre encours et des actions de recouvrement à mener."
      />

      {/* KPI principaux */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Montant en retard"
          value={formatCents(data.overdueTotalCents)}
          hint="Factures échues non soldées"
          icon={AlertTriangle}
          tone="danger"
        />
        <StatCard
          title="Factures en retard"
          value={data.overdueCount}
          hint="Nombre de factures échues"
          icon={Hash}
          tone="warning"
        />
        <StatCard
          title="DSO simplifié"
          value={`${data.dsoDays} j`}
          hint="Délai moyen de paiement estimé"
          icon={Timer}
        />
        <StatCard
          title="À relancer aujourd'hui"
          value={data.dueTodayCount}
          hint="Relances dues à exécuter"
          icon={CalendarClock}
          tone="warning"
        />
        <StatCard
          title="Bloquées (sensibles)"
          value={data.sensitiveBlockedCount}
          hint="Comptes sensibles à traiter manuellement"
          icon={ShieldAlert}
        />
        <StatCard
          title="Validation humaine"
          value={data.humanValidationCount}
          hint="Factures avec relance forte > 10 000 € en attente de validation"
          icon={UserCheck}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top 5 débiteurs */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4" /> Top 5 débiteurs par encours
            </CardTitle>
            <CardDescription>Les comptes à surveiller en priorité.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.topDebtors.length === 0 ? (
              <EmptyState icon={Building2} title="Aucun encours" description="Importez des factures pour alimenter cette vue." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Débiteur</TableHead>
                    <TableHead className="text-right">Encours</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.topDebtors.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium">{d.name}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCents(d.outstandingCents)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Timeline récente */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="size-4" /> Activité récente
            </CardTitle>
            <CardDescription>Dernières actions de recouvrement.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.timeline.length === 0 ? (
              <EmptyState icon={Activity} title="Aucune activité" description="Les imports et relances apparaîtront ici." />
            ) : (
              <ul className="space-y-3">
                {data.timeline.map((item) => (
                  <li key={item.id} className="flex items-start gap-3 text-sm">
                    <span className="bg-primary/60 mt-1.5 size-2 shrink-0 rounded-full" />
                    <div>
                      <p className="font-medium">
                        {ACTIVITY_ACTION_LABELS[item.action] ?? item.action}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/reminders/approval" className="text-primary text-sm hover:underline">
          → Relances à valider
        </Link>
        <Link href="/invoices" className="text-primary text-sm hover:underline">
          → Toutes les factures
        </Link>
        <Link href="/demo" className="text-primary text-sm hover:underline">
          → Parcours guidé
        </Link>
      </div>
    </div>
  );
}
