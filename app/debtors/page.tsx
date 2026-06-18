import { Building2, ShieldAlert } from "lucide-react";
import { prisma } from "@/server/db";
import { getCurrentOrgId } from "@/server/auth/context";
import { UNPAID_STATUSES } from "@/services/reminders";
import { formatCents } from "@/lib/format";
import { SENSITIVE_LEVEL_LABELS } from "@/lib/labels";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function DebtorsPage() {
  const orgId = await getCurrentOrgId();

  const debtors = await prisma.debtorCompany.findMany({
    where: { organizationId: orgId },
    include: {
      sensitiveAccount: true,
      _count: { select: { invoices: true } },
      invoices: {
        where: { status: { in: UNPAID_STATUSES } },
        select: { amountCents: true, paidCents: true },
      },
    },
    orderBy: { name: "asc" },
  });

  const rows = debtors
    .map((d) => ({
      id: d.id,
      name: d.name,
      city: d.city,
      invoiceCount: d._count.invoices,
      sensitive: d.sensitiveAccount,
      outstandingCents: d.invoices.reduce((sum, i) => sum + (i.amountCents - i.paidCents), 0),
    }))
    .sort((a, b) => b.outstandingCents - a.outstandingCents);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader title="Débiteurs" description={`${debtors.length} débiteur(s).`} />

      <Card>
        <CardContent className="pt-6">
          {rows.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="Aucun débiteur"
              description="Les débiteurs sont créés automatiquement lors de l'import CSV."
            />
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Débiteur</TableHead>
                    <TableHead>Ville</TableHead>
                    <TableHead className="text-right">Factures</TableHead>
                    <TableHead className="text-right">Encours</TableHead>
                    <TableHead>Sensibilité</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium">{d.name}</TableCell>
                      <TableCell>{d.city ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{d.invoiceCount}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCents(d.outstandingCents)}
                      </TableCell>
                      <TableCell>
                        {d.sensitive ? (
                          <Badge className="border-transparent bg-amber-100 text-amber-800" variant="secondary">
                            <ShieldAlert className="mr-1 size-3" /> {SENSITIVE_LEVEL_LABELS[d.sensitive.level] ?? d.sensitive.level}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
