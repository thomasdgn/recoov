"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { getCurrentOrgId, getCurrentUserId } from "@/server/auth/context";
import { runDueReminders, validateReminderEvent, type RunSummary } from "@/services/reminders";

export type RunEngineResponse =
  | { ok: true; summary: RunSummary }
  | { ok: false; error: string };

/** Lance le moteur de relance manuellement (sandbox, aucun envoi réel). */
export async function runReminderEngineAction(): Promise<RunEngineResponse> {
  try {
    const orgId = await getCurrentOrgId();
    const summary = await runDueReminders(prisma, orgId);
    revalidatePath("/reminders");
    revalidatePath("/invoices");
    return { ok: true, summary };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Échec du moteur." };
  }
}

export type ValidateResponse = { ok: boolean; message: string };

/** Valide une relance en attente (bouton « Valider la relance »). */
export async function validateReminderAction(eventId: string): Promise<ValidateResponse> {
  try {
    const orgId = await getCurrentOrgId();
    const userId = await getCurrentUserId();
    const res = await validateReminderEvent(prisma, eventId, orgId, userId);
    revalidatePath("/reminders");
    revalidatePath("/invoices");
    return res;
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Échec de la validation." };
  }
}
