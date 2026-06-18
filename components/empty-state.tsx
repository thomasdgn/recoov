import { type LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
}

/** État vide réutilisable pour les listes et tableaux. */
export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <div className="text-muted-foreground flex flex-col items-center gap-2 py-10 text-center text-sm">
      {Icon && <Icon className="size-8 opacity-60" />}
      <p className="font-medium">{title}</p>
      {description && <p className="max-w-sm text-xs">{description}</p>}
    </div>
  );
}
