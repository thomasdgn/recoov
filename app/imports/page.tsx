import Link from "next/link";
import { Upload } from "lucide-react";
import { prisma } from "@/server/db";
import { getCurrentOrgId } from "@/server/auth/context";
import { formatDateTime } from "@/lib/labels";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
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

const IMPORT_STATUS: Record<string, { label: string; className: string }> = {
  pending: { label: "En attente", className: "bg-zinc-100 text-zinc-700" },
  processing: { label: "En cours", className: "bg-blue-100 text-blue-800" },
  completed: { label: "Terminé", className: "bg-emerald-100 text-emerald-800" },
  partially_imported: { label: "Partiel", className: "bg-amber-100 text-amber-800" },
  failed: { label: "Échec", className: "bg-red-100 text-red-800" },
};

export default async function ImportsPage() {
  const orgId = await getCurrentOrgId();

  const imports = await prisma.csvImport.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Imports"
        description="Historique des imports CSV de factures."
        actions={
          <Link href="/import" className={buttonVariants()}>
            <Upload className="size-4" /> Nouvel import
          </Link>
        }
      />

      <Card>
        <CardContent className="pt-6">
          {imports.length === 0 ? (
            <EmptyState
              icon={Upload}
              title="Aucun import"
              description="Importez votre premier fichier CSV de factures."
            />
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fichier</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Lignes</TableHead>
                    <TableHead className="text-right">Importées</TableHead>
                    <TableHead className="text-right">Erreurs</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {imports.map((imp) => {
                    const s = IMPORT_STATUS[imp.status] ?? { label: imp.status, className: "" };
                    return (
                      <TableRow key={imp.id}>
                        <TableCell className="font-medium">{imp.filename}</TableCell>
                        <TableCell>{formatDateTime(imp.createdAt)}</TableCell>
                        <TableCell>
                          <Badge className={`border-transparent ${s.className}`} variant="secondary">
                            {s.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{imp.totalRows}</TableCell>
                        <TableCell className="text-right tabular-nums">{imp.importedRows}</TableCell>
                        <TableCell className="text-right tabular-nums">{imp.errorRows}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
