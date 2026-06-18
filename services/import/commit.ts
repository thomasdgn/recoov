import {
  type PrismaClient,
  InvoiceStatus,
  HumanValidationStatus,
  CsvImportStatus,
  ActivityActorType,
} from "@/lib/generated/prisma/client";
import { STRONG_ACTION_THRESHOLD_CENTS } from "@/lib/constants";
import { validateCsv } from "./validation";
import { type ImportResult, type ValidatedInvoiceRow } from "./types";

export interface CommitImportParams {
  prisma: PrismaClient;
  organizationId: string;
  userId?: string | null;
  filename: string;
  csvText: string;
  /** Date de référence pour la détection des retards (par défaut : maintenant). */
  now?: Date;
}

/** Date ISO yyyy-mm-dd (UTC) d'une Date donnée. */
function toIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Détermine le statut d'une facture importée (retard automatique). */
function resolveInvoiceStatus(dueDateIso: string, todayIso: string): InvoiceStatus {
  return dueDateIso < todayIso ? InvoiceStatus.overdue : InvoiceStatus.pending;
}

/**
 * Importe en base un CSV de factures, après re-validation côté serveur.
 *
 * - Crée les débiteurs absents (match par SIRET puis par nom).
 * - Détecte les factures en retard.
 * - Journalise l'import dans ActivityLog.
 * - Aucune relance, aucun paiement, aucune API externe.
 */
export async function commitCsvImport(params: CommitImportParams): Promise<ImportResult> {
  const { prisma, organizationId, userId, filename, csvText } = params;
  const todayIso = toIsoDay(params.now ?? new Date());

  // Re-validation serveur : on ne fait jamais confiance au client.
  const preview = validateCsv(csvText);

  const importErrors: ImportResult["errors"] = [];
  for (const row of preview.rows) {
    for (const err of row.errors) {
      importErrors.push({ line: row.line, field: err.field, message: err.message });
    }
  }

  const validRows = preview.rows.filter(
    (r): r is typeof r & { data: ValidatedInvoiceRow } => r.status === "valid" && r.data !== null,
  );

  return prisma.$transaction(
    async (tx) => {
      // CsvImport en cours de traitement.
      const csvImport = await tx.csvImport.create({
        data: {
          organizationId,
          createdById: userId ?? null,
          filename,
          status: CsvImportStatus.processing,
          totalRows: preview.totalRows,
        },
      });

      // Préchargement débiteurs existants (matching local, sans requête par ligne).
      const existingDebtors = await tx.debtorCompany.findMany({
        where: { organizationId },
        select: { id: true, name: true, siret: true },
      });
      const debtorBySiret = new Map<string, string>();
      const debtorByName = new Map<string, string>();
      for (const d of existingDebtors) {
        if (d.siret) debtorBySiret.set(d.siret, d.id);
        debtorByName.set(d.name.toLowerCase(), d.id);
      }

      // Préchargement des références de factures déjà présentes (anti-doublon DB).
      const existingInvoices = await tx.invoice.findMany({
        where: { organizationId },
        select: { reference: true },
      });
      const existingRefs = new Set(existingInvoices.map((i) => i.reference));

      let importedRows = 0;
      let debtorsCreated = 0;

      for (const row of validRows) {
        const data = row.data;

        // Anti-doublon contre la base.
        if (existingRefs.has(data.invoiceNumber)) {
          importErrors.push({
            line: row.line,
            field: "invoice_number",
            message: "Facture déjà présente en base (ignorée).",
          });
          continue;
        }

        // Résolution / création du débiteur.
        let debtorId: string | undefined;
        if (data.debtorSiret && debtorBySiret.has(data.debtorSiret)) {
          debtorId = debtorBySiret.get(data.debtorSiret);
        } else if (debtorByName.has(data.debtorName.toLowerCase())) {
          debtorId = debtorByName.get(data.debtorName.toLowerCase());
        }

        if (!debtorId) {
          const debtor = await tx.debtorCompany.create({
            data: {
              organizationId,
              name: data.debtorName,
              siret: data.debtorSiret,
              email: data.debtorEmail,
              phone: data.debtorPhone,
            },
          });
          debtorId = debtor.id;
          debtorsCreated += 1;
          if (data.debtorSiret) debtorBySiret.set(data.debtorSiret, debtor.id);
          debtorByName.set(data.debtorName.toLowerCase(), debtor.id);
        }

        const requiresHumanValidation = data.amountCents > STRONG_ACTION_THRESHOLD_CENTS;

        await tx.invoice.create({
          data: {
            organizationId,
            debtorCompanyId: debtorId,
            csvImportId: csvImport.id,
            reference: data.invoiceNumber,
            amountCents: data.amountCents,
            currency: data.currency,
            issueDate: new Date(`${data.issueDate}T00:00:00.000Z`),
            dueDate: new Date(`${data.dueDate}T00:00:00.000Z`),
            status: resolveInvoiceStatus(data.dueDate, todayIso),
            isSensitive: data.isSensitive,
            requiresHumanValidation,
            humanValidationStatus: requiresHumanValidation
              ? HumanValidationStatus.pending
              : HumanValidationStatus.not_required,
          },
        });

        existingRefs.add(data.invoiceNumber);
        importedRows += 1;
      }

      const errorRows = preview.totalRows - importedRows;
      const status: ImportResult["status"] =
        importedRows === 0
          ? CsvImportStatus.failed
          : errorRows > 0
            ? CsvImportStatus.partially_imported
            : CsvImportStatus.completed;

      await tx.csvImport.update({
        where: { id: csvImport.id },
        data: {
          status,
          importedRows,
          errorRows,
          errors: importErrors.length > 0 ? importErrors : undefined,
          completedAt: new Date(),
        },
      });

      // Journalisation de l'import.
      await tx.activityLog.create({
        data: {
          organizationId,
          actorType: userId ? ActivityActorType.user : ActivityActorType.system,
          actorUserId: userId ?? null,
          entityType: "IMPORT",
          entityId: csvImport.id,
          action: "CSV_IMPORTED",
          metadata: {
            filename,
            totalRows: preview.totalRows,
            importedRows,
            errorRows,
            debtorsCreated,
          },
        },
      });

      return {
        csvImportId: csvImport.id,
        status,
        totalRows: preview.totalRows,
        importedRows,
        errorRows,
        debtorsCreated,
        errors: importErrors,
      };
    },
    { timeout: 20_000 },
  );
}
