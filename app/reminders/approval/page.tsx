import Link from "next/link";
import { Inbox } from "lucide-react";
import { prisma } from "@/server/db";
import { getCurrentOrgId } from "@/server/auth/context";
import { ReminderEventStatus } from "@/lib/generated/prisma/client";
import { formatCents } from "@/lib/format";
import { CHANNEL_LABELS, HOLD_REASON_LABELS, formatDate } from "@/lib/labels";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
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
import { RunEngineButton, ValidateButton } from "../reminder-buttons";

export const dynamic = "force-dynamic";

export default async function ReminderApprovalPage() {
  const orgId = await getCurrentOrgId();

  const pending = await prisma.reminderEvent.findMany({
    where: { organizationId: orgId, status: ReminderEventStatus.awaiting_validation },
    include: { invoice: { include: { debtorCompany: true } }, step: true },
    orderBy: { scheduledFor: "asc" },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Relances à valider"
        description="Relances bloquées : comptes sensibles (toute action) ou relances fortes > 10 000 € (LRAR, escalade). Mode sandbox : aucun message réel n'est envoyé."
        actions={<RunEngineButton />}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">En attente de validation</CardTitle>
          <CardDescription>{pending.length} relance(s) à valider manuellement.</CardDescription>
        </CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="Aucune relance en attente"
              description="Lancez le moteur pour générer les relances dues."
            />
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Facture</TableHead>
                    <TableHead>Débiteur</TableHead>
                    <TableHead className="text-right">Montant</TableHead>
                    <TableHead>Étape</TableHead>
                    <TableHead>Canal</TableHead>
                    <TableHead>Motif</TableHead>
                    <TableHead>Prévue le</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pending.map((ev) => (
                    <TableRow key={ev.id}>
                      <TableCell className="font-medium">
                        <Link href={`/invoices/${ev.invoiceId}`} className="underline-offset-2 hover:underline">
                          {ev.invoice.reference}
                        </Link>
                      </TableCell>
                      <TableCell>{ev.invoice.debtorCompany.name}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCents(ev.invoice.amountCents, ev.invoice.currency)}
                      </TableCell>
                      <TableCell>{ev.step?.label ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{CHANNEL_LABELS[ev.channel] ?? ev.channel}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {ev.skipReason ? (HOLD_REASON_LABELS[ev.skipReason] ?? ev.skipReason) : "—"}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatDate(ev.scheduledFor)}</TableCell>
                      <TableCell className="text-right">
                        <ValidateButton eventId={ev.id} />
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
