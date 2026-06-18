"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Building2,
  Upload,
  BellRing,
  Settings2,
  ShieldCheck,
  Lock,
  Compass,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/invoices", label: "Factures", icon: FileText },
  { href: "/debtors", label: "Débiteurs", icon: Building2 },
  { href: "/reminders/approval", label: "Relances à valider", icon: BellRing },
  { href: "/imports", label: "Imports", icon: Upload },
  { href: "/settings/scenarios", label: "Scénarios", icon: Settings2 },
  { href: "/demo", label: "Parcours guidé", icon: Compass },
] as const;

/** Bandeau permanent rappelant que rien n'est envoyé réellement. */
function DemoBanner() {
  return (
    <div className="flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
      <Lock className="size-3.5" />
      Mode démo — aucun envoi réel : emails, SMS et LRAR sont simulés.
    </div>
  );
}

export function AppShell({
  children,
  demoMode = true,
}: {
  children: React.ReactNode;
  demoMode?: boolean;
}) {
  const pathname = usePathname();
  const isLanding = pathname === "/";

  return (
    <div className="flex min-h-screen flex-col">
      {demoMode && <DemoBanner />}
      <div className="flex flex-1">
        {!isLanding && (
          <aside className="bg-sidebar text-sidebar-foreground hidden w-60 shrink-0 flex-col border-r md:flex">
            <div className="flex h-14 items-center gap-2 border-b px-4">
              <ShieldCheck className="size-5 text-emerald-600" />
              <span className="text-base font-semibold tracking-tight">Recoov</span>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="border-t p-3">
              <Link
                href="/import"
                className="bg-primary text-primary-foreground hover:bg-primary/90 flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium"
              >
                <Upload className="size-4" /> Importer un CSV
              </Link>
            </div>
          </aside>
        )}
        <main className="flex-1 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}
