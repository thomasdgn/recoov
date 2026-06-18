import Link from "next/link";
import {
  LayoutDashboard,
  Upload,
  FileText,
  FileSearch,
  BellRing,
  History,
  ArrowRight,
} from "lucide-react";
import { prisma } from "@/server/db";
import { getCurrentOrgId } from "@/server/auth/context";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DemoPage() {
  const orgId = await getCurrentOrgId();

  // Facture représentative pour les liens « fiche » et « historique »
  // (la facture sensible > 10 000 €, sinon la première).
  const repInvoice =
    (await prisma.invoice.findFirst({
      where: { organizationId: orgId, reference: "INV-2026-009" },
      select: { id: true },
    })) ??
    (await prisma.invoice.findFirst({
      where: { organizationId: orgId },
      orderBy: { dueDate: "asc" },
      select: { id: true },
    }));

  const invoiceHref = repInvoice ? `/invoices/${repInvoice.id}` : "/invoices";

  const steps = [
    {
      icon: LayoutDashboard,
      title: "1. Tableau de bord",
      desc: "Vue dirigeant : DSO, montant en retard, comptes sensibles, relances à valider.",
      href: "/dashboard",
      cta: "Voir le dashboard",
    },
    {
      icon: Upload,
      title: "2. Import CSV",
      desc: "Importez un fichier d'encours, prévisualisez et corrigez les erreurs avant l'import.",
      href: "/import",
      cta: "Importer un CSV",
    },
    {
      icon: FileText,
      title: "3. Liste des factures",
      desc: "Filtrez l'encours, repérez les retards et les factures sensibles.",
      href: "/invoices",
      cta: "Voir les factures",
    },
    {
      icon: FileSearch,
      title: "4. Fiche facture",
      desc: "Détail d'une facture, prochaine relance prévue et historique.",
      href: invoiceHref,
      cta: "Ouvrir une fiche",
    },
    {
      icon: BellRing,
      title: "5. Relances à valider",
      desc: "Validez manuellement les relances bloquées : comptes sensibles (toute relance) ou relances fortes > 10 000 € (LRAR, escalade).",
      href: "/reminders/approval",
      cta: "Voir la file de validation",
    },
    {
      icon: History,
      title: "6. Historique",
      desc: "Sur la fiche facture, retrouvez le journal des relances (toutes simulées).",
      href: invoiceHref,
      cta: "Voir l'historique",
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <PageHeader
        title="Parcours guidé de la démo"
        description="Suivez les 6 étapes dans l'ordre pour présenter Recoov de bout en bout."
      />

      <div className="space-y-3">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.title}>
              <CardContent className="flex items-center gap-4 py-4">
                <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-md">
                  <Icon className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{s.title}</p>
                  <p className="text-muted-foreground text-sm">{s.desc}</p>
                </div>
                <Link href={s.href} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}>
                  {s.cta} <ArrowRight className="size-4" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
