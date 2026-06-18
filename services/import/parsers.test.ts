import { describe, it, expect } from "vitest";
import {
  parseAmountToCents,
  parseDateToIso,
  parseBoolean,
  normalizeSiret,
  isValidSiret,
} from "./parsers";

describe("parseAmountToCents", () => {
  it("parse les entiers et décimaux simples", () => {
    expect(parseAmountToCents("1234")).toBe(123400);
    expect(parseAmountToCents("1234.56")).toBe(123456);
  });

  it("parse le format français (virgule décimale)", () => {
    expect(parseAmountToCents("1234,56")).toBe(123456);
    expect(parseAmountToCents("1 234,56")).toBe(123456);
    expect(parseAmountToCents("1.234,56")).toBe(123456);
  });

  it("parse le format US (virgule = milliers)", () => {
    expect(parseAmountToCents("1,234.56")).toBe(123456);
  });

  it("ignore les symboles monétaires et espaces insécables", () => {
    expect(parseAmountToCents("€ 1 200")).toBe(120000);
    expect(parseAmountToCents("1 200,00")).toBe(120000);
  });

  it("arrondit au centime", () => {
    expect(parseAmountToCents("10.005")).toBe(1001);
  });

  it("retourne null pour les valeurs non numériques ou vides", () => {
    expect(parseAmountToCents("")).toBeNull();
    expect(parseAmountToCents("abc")).toBeNull();
    expect(parseAmountToCents("12,34,56")).toBeNull();
  });
});

describe("parseDateToIso", () => {
  it("accepte l'ISO yyyy-mm-dd", () => {
    expect(parseDateToIso("2026-03-15")).toBe("2026-03-15");
    expect(parseDateToIso("2026-3-5")).toBe("2026-03-05");
  });

  it("accepte le format FR jj/mm/aaaa et jj-mm-aaaa", () => {
    expect(parseDateToIso("15/03/2026")).toBe("2026-03-15");
    expect(parseDateToIso("05-03-2026")).toBe("2026-03-05");
  });

  it("rejette les dates impossibles", () => {
    expect(parseDateToIso("2026-02-31")).toBeNull();
    expect(parseDateToIso("31/13/2026")).toBeNull();
  });

  it("rejette les formats inconnus et vides", () => {
    expect(parseDateToIso("")).toBeNull();
    expect(parseDateToIso("15 mars 2026")).toBeNull();
    expect(parseDateToIso("2026/03/15")).toBeNull();
  });
});

describe("parseBoolean", () => {
  it("reconnaît les valeurs vraies", () => {
    for (const v of ["true", "1", "oui", "yes", "vrai", "O"]) {
      expect(parseBoolean(v)).toBe(true);
    }
  });

  it("reconnaît les valeurs fausses (vide = false)", () => {
    for (const v of ["false", "0", "non", "no", "faux", ""]) {
      expect(parseBoolean(v)).toBe(false);
    }
  });

  it("retourne null pour une valeur non reconnue", () => {
    expect(parseBoolean("peut-être")).toBeNull();
  });
});

describe("SIRET", () => {
  it("normalise en retirant les espaces", () => {
    expect(normalizeSiret("123 456 789 00012")).toBe("12345678900012");
    expect(normalizeSiret("")).toBeNull();
  });

  it("valide 14 chiffres", () => {
    expect(isValidSiret("12345678900012")).toBe(true);
    expect(isValidSiret("123")).toBe(false);
    expect(isValidSiret("1234567890001A")).toBe(false);
  });
});
