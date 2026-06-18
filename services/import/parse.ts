import Papa from "papaparse";
import { type RawCsvRow } from "./types";

export interface ParsedCsv {
  /** En-têtes détectés (normalisés en minuscules, trim). */
  headers: string[];
  /** Lignes de données (clés = en-têtes normalisés). */
  rows: RawCsvRow[];
}

/**
 * Parse le contenu textuel d'un CSV en lignes objet.
 * 100 % local (PapaParse) — aucune API externe.
 */
export function parseCsv(content: string): ParsedCsv {
  const result = Papa.parse<RawCsvRow>(content, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim().toLowerCase(),
    transform: (value) => value.trim(),
  });

  const headers = (result.meta.fields ?? []).map((h) => h.trim().toLowerCase());

  return {
    headers,
    rows: result.data,
  };
}
