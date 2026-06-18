import { Settings2, ShieldAlert } from "lucide-react";
import { prisma } from "@/server/db";
import { getCurrentOrgId } from "@/server/auth/context";
import { CHANNEL_LABELS } from "@/lib/labels";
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

export const dynamic = "force-dynamic";

const TONE_LABELS: Record<string, string> = {
  friendly: "Amiable",
  neutral: "Neutre",
  firm: "Ferme",
  formal: "Formel",
};

export default async function ScenariosPage() {
  const orgId = await getCurrentOrgId();

  const scenarios = await prisma.reminderScenario.findMany({
    where: { organizationId: orgId },
    include: { steps: { orderBy: { order: "asc" } } },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <PageHeader
        title="Scénarios de relance"
        description="Séquences de relance appliquées aux factures échues. Édition à venir."
      />

      {scenarios.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={Settings2}
              title="Aucun scénario"
              description="Le scénario standard est créé par la seed de démonstration."
            />
          </CardContent>
        </Card>
      ) : (
        scenarios.map((sc) => (
          <Card key={sc.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base">{sc.name}</CardTitle>
                {sc.isDefault && <Badge variant="secondary">Par défaut</Badge>}
                <Badge
                  className={
                    sc.isActive
                      ? "border-transparent bg-emerald-100 text-emerald-800"
                      : "border-transparent bg-zinc-100 text-zinc-600"
                  }
                  variant="secondary"
                >
                  {sc.isActive ? "Actif" : "Inactif"}
                </Badge>
              </div>
              {sc.description && <CardDescription>{sc.description}</CardDescription>}
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Déclenchement</TableHead>
                      <TableHead>Libellé</TableHead>
                      <TableHead>Canal</TableHead>
                      <TableHead>Ton</TableHead>
                      <TableHead>Relance forte</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sc.steps.map((step) => (
                      <TableRow key={step.id}>
                        <TableCell className="text-muted-foreground">{step.order}</TableCell>
                        <TableCell className="font-medium">J+{step.offsetDays}</TableCell>
                        <TableCell>{step.label}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{CHANNEL_LABELS[step.channel] ?? step.channel}</Badge>
                        </TableCell>
                        <TableCell>{TONE_LABELS[step.tone] ?? step.tone}</TableCell>
                        <TableCell>
                          {step.isStrongAction ? (
                            <Badge className="border-transparent bg-amber-100 text-amber-800" variant="secondary">
                              <ShieldAlert className="mr-1 size-3" /> Oui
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
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
