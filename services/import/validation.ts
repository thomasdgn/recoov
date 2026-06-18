import {
  EXPECTED_HEADERS,
  REQUIRED_HEADERS,
  type ImportPreview,
  type PreviewRow,
  type RawCsvRow,
  type RowError,
  type ValidatedInvoiceRow,
} from "./types";
import { parseCsv } from "./parse";
import {
  isValidSiret,
  normalizeSiret,
  parseAmountToCents,
  parseBoolean,
  parseDateToIso,
} from "./parsers";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+]?[\d\s().-]{6,20}$/;

function get(row: RawCsvRow, key: string): string {
  return (row[key] ?? "").trim();
}

/** Valide et normalise une ligne brute. Retourne data + erreurs. */
export function validateRow(row: RawCsvRow): {
  data: ValidatedInvoiceRow | null;
  errors: RowError[];
} {
  const errors: RowError[] = [];

  // --- Débiteur ---
  const debtorName = get(row, "debtor_name");
  if (!debtorName) {
    errors.push({ field: "debtor_name", message: "Nom du débiteur obligatoire." });
  }

  let debtorSiret: string | null = null;
  const siretRaw = get(row, "debtor_siret");
  if (siretRaw) {
    debtorSiret = normalizeSiret(siretRaw);
    if (debtorSiret && !isValidSiret(debtorSiret)) {
      errors.push({ field: "debtor_siret", message: "SIRET invalide (14 chiffres attendus)." });
    }
  }

  let debtorEmail: string | null = null;
  const emailRaw = get(row, "debtor_email");
  if (emailRaw) {
    if (EMAIL_RE.test(emailRaw)) {
      debtorEmail = emailRaw.toLowerCase();
    } else {
      errors.push({ field: "debtor_email", message: "Email invalide." });
    }
  }

  let debtorPhone: string | null = null;
  const phoneRaw = get(row, "debtor_phone");
  if (phoneRaw) {
    if (PHONE_RE.test(phoneRaw)) {
      debtorPhone = phoneRaw;
    } else {
      errors.push({ field: "debtor_phone", message: "Téléphone invalide." });
    }
  }

  // --- Facture ---
  const invoiceNumber = get(row, "invoice_number");
  if (!invoiceNumber) {
    errors.push({ field: "invoice_number", message: "Numéro de facture obligatoire." });
  }

  let amountCents = 0;
  const amountRaw = get(row, "invoice_amount");
  if (!amountRaw) {
    errors.push({ field: "invoice_amount", message: "Montant obligatoire." });
  } else {
    const parsed = parseAmountToCents(amountRaw);
    if (parsed === null) {
      errors.push({ field: "invoice_amount", message: "Montant non numérique." });
    } else if (parsed <= 0) {
      errors.push({ field: "invoice_amount", message: "Le montant doit être strictement positif." });
    } else {
      amountCents = parsed;
    }
  }

  let issueDate: string | null = null;
  const issueRaw = get(row, "invoice_issue_date");
  if (!issueRaw) {
    errors.push({ field: "invoice_issue_date", message: "Date d'émission obligatoire." });
  } else {
    issueDate = parseDateToIso(issueRaw);
    if (!issueDate) {
      errors.push({ field: "invoice_issue_date", message: "Date d'émission invalide (attendu yyyy-mm-dd ou jj/mm/aaaa)." });
    }
  }

  let dueDate: string | null = null;
  const dueRaw = get(row, "invoice_due_date");
  if (!dueRaw) {
    errors.push({ field: "invoice_due_date", message: "Date d'échéance obligatoire." });
  } else {
    dueDate = parseDateToIso(dueRaw);
    if (!dueDate) {
      errors.push({ field: "invoice_due_date", message: "Date d'échéance invalide (attendu yyyy-mm-dd ou jj/mm/aaaa)." });
    }
  }

  if (issueDate && dueDate && dueDate < issueDate) {
    errors.push({ field: "invoice_due_date", message: "L'échéance est antérieure à l'émission." });
  }

  // --- Devise ---
  let currency = "EUR";
  const currencyRaw = get(row, "invoice_currency");
  if (currencyRaw) {
    if (/^[A-Za-z]{3}$/.test(currencyRaw)) {
      currency = currencyRaw.toUpperCase();
    } else {
      errors.push({ field: "invoice_currency", message: "Devise invalide (code ISO à 3 lettres attendu)." });
    }
  }

  // --- Sensibilité ---
  let isSensitive = false;
  const sensitiveRaw = get(row, "is_sensitive");
  const parsedBool = parseBoolean(sensitiveRaw);
  if (parsedBool === null) {
    errors.push({ field: "is_sensitive", message: "Valeur booléenne non reconnue (true/false, oui/non, 1/0)." });
  } else {
    isSensitive = parsedBool;
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      debtorName,
      debtorSiret,
      debtorEmail,
      debtorPhone,
      invoiceNumber,
      amountCents,
      currency,
      issueDate: issueDate as string,
      dueDate: dueDate as string,
      isSensitive,
    },
    errors: [],
  };
}

/**
 * Valide un ensemble de lignes brutes et détecte les doublons de numéro de
 * facture à l'intérieur du fichier.
 */
export function validateRows(rows: RawCsvRow[], headers: string[]): ImportPreview {
  const missingHeaders = REQUIRED_HEADERS.filter((h) => !headers.includes(h));
  const unknownHeaders = headers.filter(
    (h) => !(EXPECTED_HEADERS as readonly string[]).includes(h),
  );

  const seenInvoiceNumbers = new Map<string, number>(); // numéro -> 1re ligne
  const previewRows: PreviewRow[] = [];

  rows.forEach((raw, index) => {
    const line = index + 1;
    const { data, errors } = validateRow(raw);

    // Doublon de numéro de facture dans le fichier.
    if (data) {
      const firstLine = seenInvoiceNumbers.get(data.invoiceNumber);
      if (firstLine !== undefined) {
        errors.push({
          field: "invoice_number",
          message: `Numéro de facture en doublon dans le fichier (déjà ligne ${firstLine}).`,
        });
      } else {
        seenInvoiceNumbers.set(data.invoiceNumber, line);
      }
    }

    const hasErrors = errors.length > 0;
    previewRows.push({
      line,
      raw,
      status: hasErrors ? "error" : "valid",
      data: hasErrors ? null : data,
      errors,
    });
  });

  const validRows = previewRows.filter((r) => r.status === "valid").length;

  return {
    totalRows: previewRows.length,
    validRows,
    errorRows: previewRows.length - validRows,
    missingHeaders,
    unknownHeaders,
    rows: previewRows,
  };
}

/** Parse + valide un contenu CSV complet. */
export function validateCsv(content: string): ImportPreview {
  const { headers, rows } = parseCsv(content);
  return validateRows(rows, headers);
}
