import Link from "next/link";
import { prisma } from "@/server/db";
import { getCurrentOrgId } from "@/server/auth/context";
import { formatCents } from "@/lib/format";
import { formatDate } from "@/lib/labels";
import { PageHeader } from "@/components/page-header";
import { InvoiceStatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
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

export default async function InvoicesPage() {
  const orgId = await getCurrentOrgId();

  const invoices = await prisma.invoice.findMany({
    where: { organizationId: orgId },
    include: { debtorCompany: true, _count: { select: { reminderEvents: true } } },
    orderBy: { dueDate: "asc" },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader title="Factures" description={`${invoices.length} facture(s).`} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Encours</CardTitle>
          <CardDescription>Cliquez une facture pour voir l&apos;historique des relances.</CardDescription>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              Aucune facture. Importez un CSV depuis la page Import.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Facture</TableHead>
                    <TableHead>Débiteur</TableHead>
                    <TableHead className="text-right">Montant</TableHead>
                    <TableHead>Échéance</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Sensible</TableHead>
                    <TableHead className="text-right">Relances</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-medium">
                        <Link href={`/invoices/${inv.id}`} className="underline-offset-2 hover:underline">
                          {inv.reference}
                        </Link>
                      </TableCell>
                      <TableCell>{inv.debtorCompany.name}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCents(inv.amountCents, inv.currency)}
                      </TableCell>
                      <TableCell>{formatDate(inv.dueDate)}</TableCell>
                      <TableCell>
                        <InvoiceStatusBadge status={inv.status} />
                      </TableCell>
                      <TableCell>{inv.isSensitive ? <Badge variant="outline">Sensible</Badge> : "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{inv._count.reminderEvents}</TableCell>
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
