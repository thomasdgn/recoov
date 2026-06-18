/** Types de la feature d'import CSV de factures. */

/** En-têtes CSV attendus (ordre indicatif). */
export const EXPECTED_HEADERS = [
  "debtor_name",
  "debtor_siret",
  "debtor_email",
  "debtor_phone",
  "invoice_number",
  "invoice_amount",
  "invoice_issue_date",
  "invoice_due_date",
  "invoice_currency",
  "is_sensitive",
] as const;

export type ExpectedHeader = (typeof EXPECTED_HEADERS)[number];

/** En-têtes obligatoires (sans eux, on ne peut pas créer une facture). */
export const REQUIRED_HEADERS: ExpectedHeader[] = [
  "debtor_name",
  "invoice_number",
  "invoice_amount",
  "invoice_issue_date",
  "invoice_due_date",
];

/** Ligne brute issue du parsing (valeurs string, clés = en-têtes). */
export type RawCsvRow = Record<string, string>;

/** Erreur attachée à une ligne (et éventuellement à un champ). */
export interface RowError {
  field?: string;
  message: string;
}

/**
 * Ligne validée et normalisée, prête pour l'import.
 * Dates en ISO (sérialisable au travers des Server Actions).
 */
export interface ValidatedInvoiceRow {
  debtorName: string;
  debtorSiret: string | null;
  debtorEmail: string | null;
  debtorPhone: string | null;
  invoiceNumber: string;
  amountCents: number;
  currency: string;
  issueDate: string; // ISO yyyy-mm-dd
  dueDate: string; // ISO yyyy-mm-dd
  isSensitive: boolean;
}

/** Résultat de validation pour une ligne (preview). */
export interface PreviewRow {
  /** Numéro de ligne dans le fichier (1 = première ligne de données). */
  line: number;
  raw: RawCsvRow;
  status: "valid" | "error";
  data: ValidatedInvoiceRow | null;
  errors: RowError[];
}

/** Aperçu complet d'un fichier CSV avant import. */
export interface ImportPreview {
  totalRows: number;
  validRows: number;
  errorRows: number;
  /** En-têtes obligatoires manquants (bloquant). */
  missingHeaders: string[];
  /** En-têtes inconnus rencontrés (non bloquant). */
  unknownHeaders: string[];
  rows: PreviewRow[];
}

/** Résultat d'un import effectif en base. */
export interface ImportResult {
  csvImportId: string;
  status: "completed" | "partially_imported" | "failed";
  totalRows: number;
  importedRows: number;
  errorRows: number;
  debtorsCreated: number;
  errors: Array<{ line: number; field?: string; message: string }>;
}
