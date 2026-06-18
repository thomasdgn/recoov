"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { runReminderEngineAction, validateReminderAction } from "./actions";

/** Bouton « Lancer le moteur » (déclenche le moteur de relance manuel). */
export function RunEngineButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function run() {
    setMessage(null);
    startTransition(async () => {
      const res = await runReminderEngineAction();
      if (res.ok) {
        const s = res.summary;
        setMessage(
          `Moteur exécuté : ${s.invoicesScanned} facture(s) analysée(s) — ${s.sent} envoyée(s), ${s.held} en validation, ${s.skipped} ignorée(s), ${s.failed} échec(s).`,
        );
      } else {
        setMessage(res.error);
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button onClick={run} disabled={isPending}>
        {isPending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
        Lancer le moteur
      </Button>
      {message && <p className="text-muted-foreground max-w-md text-right text-xs">{message}</p>}
    </div>
  );
}

/** Bouton « Valider la relance » pour une relance en attente. */
export function ValidateButton({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function validate() {
    setError(null);
    startTransition(async () => {
      const res = await validateReminderAction(eventId);
      if (!res.ok) setError(res.message);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button size="sm" onClick={validate} disabled={isPending}>
        {isPending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
        Valider la relance
      </Button>
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
