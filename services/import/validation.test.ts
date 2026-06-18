import { describe, it, expect } from "vitest";
import { validateRow, validateRows, validateCsv } from "./validation";
import { type RawCsvRow } from "./types";

const HEADERS = [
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
];

function row(overrides: Partial<RawCsvRow> = {}): RawCsvRow {
  return {
    debtor_name: "Atelier Martin",
    debtor_siret: "12345678900012",
    debtor_email: "compta@martin.fr",
    debtor_phone: "+33123456789",
    invoice_number: "INV-001",
    invoice_amount: "1200,50",
    invoice_issue_date: "2026-01-10",
    invoice_due_date: "2026-02-10",
    invoice_currency: "EUR",
    is_sensitive: "false",
    ...overrides,
  };
}

describe("validateRow", () => {
  it("valide et normalise une ligne correcte", () => {
    const { data, errors } = validateRow(row());
    expect(errors).toHaveLength(0);
    expect(data).toEqual({
      debtorName: "Atelier Martin",
      debtorSiret: "12345678900012",
      debtorEmail: "compta@martin.fr",
      debtorPhone: "+33123456789",
      invoiceNumber: "INV-001",
      amountCents: 120050,
      currency: "EUR",
      issueDate: "2026-01-10",
      dueDate: "2026-02-10",
      isSensitive: false,
    });
  });

  it("défaut devise EUR et champs optionnels vides", () => {
    const { data, errors } = validateRow(
      row({ debtor_siret: "", debtor_email: "", debtor_phone: "", invoice_currency: "", is_sensitive: "" }),
    );
    expect(errors).toHaveLength(0);
    expect(data?.currency).toBe("EUR");
    expect(data?.debtorSiret).toBeNull();
    expect(data?.debtorEmail).toBeNull();
    expect(data?.isSensitive).toBe(false);
  });

  it("exige les champs obligatoires", () => {
    const { data, errors } = validateRow(
      row({ debtor_name: "", invoice_number: "", invoice_amount: "", invoice_issue_date: "", invoice_due_date: "" }),
    );
    expect(data).toBeNull();
    const fields = errors.map((e) => e.field);
    expect(fields).toEqual(
      expect.arrayContaining([
        "debtor_name",
        "invoice_number",
        "invoice_amount",
        "invoice_issue_date",
        "invoice_due_date",
      ]),
    );
  });

  it("rejette un montant négatif ou nul", () => {
    expect(validateRow(row({ invoice_amount: "0" })).errors.some((e) => e.field === "invoice_amount")).toBe(true);
    expect(validateRow(row({ invoice_amount: "-50" })).errors.some((e) => e.field === "invoice_amount")).toBe(true);
  });

  it("rejette un email et un SIRET invalides", () => {
    const { errors } = validateRow(row({ debtor_email: "pas-un-email", debtor_siret: "123" }));
    expect(errors.some((e) => e.field === "debtor_email")).toBe(true);
    expect(errors.some((e) => e.field === "debtor_siret")).toBe(true);
  });

  it("rejette une échéance antérieure à l'émission", () => {
    const { errors } = validateRow(row({ invoice_issue_date: "2026-02-10", invoice_due_date: "2026-01-10" }));
    expect(errors.some((e) => e.field === "invoice_due_date")).toBe(true);
  });

  it("marque is_sensitive=true correctement", () => {
    expect(validateRow(row({ is_sensitive: "oui" })).data?.isSensitive).toBe(true);
    expect(validateRow(row({ is_sensitive: "n'importe quoi" })).errors.some((e) => e.field === "is_sensitive")).toBe(true);
  });
});

describe("validateRows", () => {
  it("détecte les en-têtes obligatoires manquants", () => {
    const preview = validateRows([], ["debtor_name", "invoice_number"]);
    expect(preview.missingHeaders).toEqual(
      expect.arrayContaining(["invoice_amount", "invoice_issue_date", "invoice_due_date"]),
    );
  });

  it("signale les en-têtes inconnus", () => {
    const preview = validateRows([row()], [...HEADERS, "colonne_exotique"]);
    expect(preview.unknownHeaders).toContain("colonne_exotique");
  });

  it("détecte les doublons de numéro de facture dans le fichier", () => {
    const preview = validateRows([row({ invoice_number: "DUP" }), row({ invoice_number: "DUP" })], HEADERS);
    expect(preview.validRows).toBe(1);
    expect(preview.errorRows).toBe(1);
    expect(preview.rows[1].errors.some((e) => e.message.includes("doublon"))).toBe(true);
  });

  it("compte correctement lignes valides et en erreur", () => {
    const preview = validateRows(
      [row({ invoice_number: "A" }), row({ invoice_number: "B", invoice_amount: "abc" })],
      HEADERS,
    );
    expect(preview.totalRows).toBe(2);
    expect(preview.validRows).toBe(1);
    expect(preview.errorRows).toBe(1);
  });
});

describe("validateCsv", () => {
  it("parse et valide un CSV complet", () => {
    const csv = [
      HEADERS.join(","),
      "Atelier Martin,12345678900012,compta@martin.fr,+33123456789,INV-100,\"1 200,00\",2026-01-10,2026-02-10,EUR,false",
      "Boulangerie Petit,,contact@petit.fr,,INV-101,500.00,2026-01-05,2026-01-20,,oui",
    ].join("\n");

    const preview = validateCsv(csv);
    expect(preview.totalRows).toBe(2);
    expect(preview.validRows).toBe(2);
    expect(preview.rows[0].data?.amountCents).toBe(120000);
    expect(preview.rows[1].data?.isSensitive).toBe(true);
    expect(preview.rows[1].data?.currency).toBe("EUR");
  });

  it("remonte les erreurs ligne par ligne", () => {
    const csv = [
      HEADERS.join(","),
      "Atelier Martin,12345678900012,compta@martin.fr,+33123456789,INV-100,1200,2026-01-10,2026-02-10,EUR,false",
      ",,bad-email,,,montant-ko,date-ko,2026-02-10,EUR,false",
    ].join("\n");

    const preview = validateCsv(csv);
    expect(preview.validRows).toBe(1);
    expect(preview.errorRows).toBe(1);
    expect(preview.rows[1].errors.length).toBeGreaterThan(0);
  });
});
