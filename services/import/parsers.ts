/** Parseurs de champs purs (montants, dates, booléens, SIRET). Testables en isolation. */

/**
 * Convertit un montant texte en centimes (entier).
 * Accepte : "1234.56", "1234,56", "1 234,56", "1.234,56", "1234", "€ 1 200".
 * Retourne null si non parsable.
 */
export function parseAmountToCents(raw: string): number | null {
  if (raw == null) return null;
  let s = raw.trim();
  if (s === "") return null;

  // Retire symboles monétaires et espaces (y compris insécables).
  s = s.replace(/[€$£\s ]/g, "");
  if (s === "") return null;

  const hasComma = s.includes(",");
  const hasDot = s.includes(".");

  if (hasComma && hasDot) {
    // Le dernier séparateur rencontré est le séparateur décimal.
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
      // format FR : "1.234,56" → point = milliers, virgule = décimale
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      // format US : "1,234.56" → virgule = milliers
      s = s.replace(/,/g, "");
    }
  } else if (hasComma) {
    // Virgule seule = séparateur décimal.
    s = s.replace(",", ".");
  }

  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;

  const value = Number(s);
  if (!Number.isFinite(value)) return null;

  return Math.round(value * 100);
}

/**
 * Parse une date au format ISO (yyyy-mm-dd) ou FR (dd/mm/yyyy, dd-mm-yyyy).
 * Retourne une chaîne ISO yyyy-mm-dd, ou null si invalide.
 */
export function parseDateToIso(raw: string): string | null {
  if (raw == null) return null;
  const s = raw.trim();
  if (s === "") return null;

  let year: number;
  let month: number;
  let day: number;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const fr = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);

  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (fr) {
    day = Number(fr[1]);
    month = Number(fr[2]);
    year = Number(fr[3]);
  } else {
    return null;
  }

  // Validation stricte (rejette 2026-02-31).
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

const TRUE_VALUES = new Set(["true", "1", "oui", "yes", "vrai", "o", "y"]);
const FALSE_VALUES = new Set(["false", "0", "non", "no", "faux", "n", ""]);

/**
 * Normalise une valeur booléenne textuelle (is_sensitive).
 * Retourne null si la valeur n'est pas reconnue.
 */
export function parseBoolean(raw: string): boolean | null {
  if (raw == null) return false;
  const s = raw.trim().toLowerCase();
  if (TRUE_VALUES.has(s)) return true;
  if (FALSE_VALUES.has(s)) return false;
  return null;
}

/** Normalise un SIRET : retire les espaces. Retourne null si vide. */
export function normalizeSiret(raw: string): string | null {
  if (raw == null) return null;
  const s = raw.replace(/[\s ]/g, "");
  return s === "" ? null : s;
}

/** Vrai si le SIRET est composé de 14 chiffres. */
export function isValidSiret(siret: string): boolean {
  return /^\d{14}$/.test(siret);
}
