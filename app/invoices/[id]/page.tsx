import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/server/db";
import { calculateNextReminder } from "@/services/reminders";
import { formatCents } from "@/lib/format";
import { CHANNEL_LABELS, HOLD_REASON_LABELS, HUMAN_VALIDATION_STATUS_LABELS, formatDate } from "@/lib/labels";
import { InvoiceStatusBadge, ReminderStatusBadge } from "@/components/status-badge";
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

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      debtorCompany: true,
      reminderEvents: { include: { step: true }, orderBy: { createdAt: "desc" } },
    },
  });

  if (!invoice) notFound();

  const next = await calculateNextReminder(prisma, invoice.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <Link href="/invoices" className="text-muted-foreground inline-flex items-center gap-1 text-sm hover:underline">
        <ArrowLeft className="size-4" /> Retour aux factures
      </Link>

      {/* En-tête facture */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-xl">{invoice.reference}</CardTitle>
            <div className="flex flex-wrap gap-2">
              <InvoiceStatusBadge status={invoice.status} />
              {invoice.isSensitive && <Badge variant="outline">Sensible</Badge>}
              {invoice.requiresHumanValidation && (
                <Badge variant="destructive">
                  Validation humaine — {HUMAN_VALIDATION_STATUS_LABELS[invoice.humanValidationStatus] ?? invoice.humanValidationStatus}
                </Badge>
              )}
            </div>
          </div>
          <CardDescription>{invoice.debtorCompany.name}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <p className="text-muted-foreground">Montant</p>
            <p className="font-medium tabular-nums">{formatCents(invoice.amountCents, invoice.currency)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Émission</p>
            <p className="font-medium">{formatDate(invoice.issueDate)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Échéance</p>
            <p className="font-medium">{formatDate(invoice.dueDate)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Prochaine relance</p>
            <p className="font-medium">
              {next ? `${next.step.label} (${formatDate(next.scheduledFor)})` : "—"}
              {next && !next.dueNow ? " · à venir" : next ? " · due" : ""}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Historique des relances */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Historique des relances</CardTitle>
          <CardDescription>{invoice.reminderEvents.length} événement(s).</CardDescription>
        </CardHeader>
        <CardContent>
          {invoice.reminderEvents.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              Aucune relance pour cette facture.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Étape</TableHead>
                    <TableHead>Canal</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Détail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.reminderEvents.map((ev) => (
                    <TableRow key={ev.id}>
                      <TableCell className="whitespace-nowrap">{formatDate(ev.createdAt)}</TableCell>
                      <TableCell>{ev.step?.label ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{CHANNEL_LABELS[ev.channel] ?? ev.channel}</Badge>
                      </TableCell>
                      <TableCell>
                        <ReminderStatusBadge status={ev.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs">
                        {ev.skipReason
                          ? (HOLD_REASON_LABELS[ev.skipReason] ?? ev.skipReason)
                          : ev.simulated
                            ? "Envoi simulé (sandbox)"
                            : "—"}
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
