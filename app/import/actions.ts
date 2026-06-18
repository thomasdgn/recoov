"use server";

import { revalidatePath } from "next/cache";
import { validateCsv, commitCsvImport, type ImportPreview, type ImportResult } from "@/services/import";
import { prisma } from "@/server/db";
import { getCurrentOrgId, getCurrentUserId } from "@/server/auth/context";

const MAX_CSV_BYTES = 5 * 1024 * 1024; // 5 Mo

export type PreviewResponse =
  | { ok: true; preview: ImportPreview }
  | { ok: false; error: string };

export type CommitResponse =
  | { ok: true; result: ImportResult }
  | { ok: false; error: string };

/** Étape 1 : prévisualisation (parsing + validation, AUCUNE écriture en base). */
export async function previewImport(csvText: string): Promise<PreviewResponse> {
  if (!csvText || csvText.trim() === "") {
    return { ok: false, error: "Le fichier est vide." };
  }
  if (Buffer.byteLength(csvText, "utf8") > MAX_CSV_BYTES) {
    return { ok: false, error: "Fichier trop volumineux (max 5 Mo)." };
  }

  try {
    const preview = validateCsv(csvText);
    return { ok: true, preview };
  } catch {
    return { ok: false, error: "Impossible de lire le fichier CSV." };
  }
}

/** Étape 2 : import définitif après confirmation (re-validation serveur). */
export async function commitImport(csvText: string, filename: string): Promise<CommitResponse> {
  if (!csvText || csvText.trim() === "") {
    return { ok: false, error: "Le fichier est vide." };
  }
  if (Buffer.byteLength(csvText, "utf8") > MAX_CSV_BYTES) {
    return { ok: false, error: "Fichier trop volumineux (max 5 Mo)." };
  }

  try {
    const organizationId = await getCurrentOrgId();
    const userId = await getCurrentUserId();

    const result = await commitCsvImport({
      prisma,
      organizationId,
      userId,
      filename: filename || "import.csv",
      csvText,
    });

    revalidatePath("/import");
    return { ok: true, result };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Échec de l'import.";
    return { ok: false, error: message };
  }
}
