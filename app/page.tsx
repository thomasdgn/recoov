import Link from "next/link";
import {
  ShieldCheck,
  ArrowRight,
  Upload,
  FileText,
  BellRing,
  ShieldAlert,
  LayoutDashboard,
  History,
  Compass,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const FEATURES = [
  { icon: Upload, title: "Import CSV d'encours", desc: "Importez vos factures clients en quelques secondes, validation ligne par ligne." },
  { icon: FileText, title: "Débiteurs & factures", desc: "Suivez l'encours, les retards et les statuts de chaque facture." },
  { icon: BellRing, title: "Scénarios de relance", desc: "Email, SMS et LRAR — simulés (J+1, J+8, J+15, J+45)." },
  { icon: ShieldAlert, title: "Comptes sensibles & validation", desc: "Les comptes sensibles bloquent toute relance automatique. Les relances fortes (LRAR) > 10 000 € nécessitent une validation humaine." },
  { icon: LayoutDashboard, title: "Dashboard PME", desc: "DSO, montant en retard, actions à mener — en un coup d'œil." },
  { icon: History, title: "Historique d'activité", desc: "Chaque relance et import est tracé et auditable." },
];

export default function LandingPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-16">
      {/* Hero */}
      <div className="flex flex-col items-center text-center">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="size-7 text-emerald-600" />
          <span className="text-2xl font-semibold tracking-tight">Recoov</span>
        </div>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance">
          Le recouvrement amiable, automatisé et piloté, pour les PME
        </h1>
        <p className="text-muted-foreground mt-4 max-w-xl text-lg">
          Importez vos factures en retard, automatisez des relances amiables, protégez vos comptes
          sensibles et gardez l&apos;œil sur votre DSO.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/dashboard" className={cn(buttonVariants({ size: "lg" }))}>
            Entrer dans la démo <ArrowRight className="size-4" />
          </Link>
          <Link href="/demo" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
            <Compass className="size-4" /> Parcours guidé
          </Link>
        </div>
        <p className="text-muted-foreground mt-4 text-xs">
          Démo — données fictives, aucun envoi réel (email · SMS · LRAR simulés).
        </p>
      </div>

      {/* Features */}
      <div className="mt-16 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => {
          const Icon = f.icon;
          return (
            <div key={f.title} className="rounded-lg border p-5">
              <Icon className="text-emerald-600 size-5" />
              <h3 className="mt-3 font-medium">{f.title}</h3>
              <p className="text-muted-foreground mt-1 text-sm">{f.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
