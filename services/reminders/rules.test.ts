import { describe, it, expect } from "vitest";
import { InvoiceStatus, HumanValidationStatus } from "@/lib/generated/prisma/client";
import { decideReminderAction, type DecisionInput } from "./rules";

function input(overrides: Partial<DecisionInput> = {}): DecisionInput {
  return {
    amountCents: 50_000, // 500 €
    isSensitive: false,
    status: InvoiceStatus.overdue,
    humanValidationStatus: HumanValidationStatus.not_required,
    stepIsStrongAction: false,
    ...overrides,
  };
}

describe("decideReminderAction", () => {
  it("envoie une relance standard sur facture relançable non sensible", () => {
    expect(decideReminderAction(input())).toEqual({ kind: "send" });
  });

  it("ignore une facture non relançable (payée)", () => {
    expect(decideReminderAction(input({ status: InvoiceStatus.paid }))).toEqual({
      kind: "skip",
      reason: "INVOICE_NOT_RELANCABLE",
    });
  });

  describe("règle compte/facture sensible", () => {
    it("met en validation humaine, jamais d'envoi automatique", () => {
      expect(decideReminderAction(input({ isSensitive: true }))).toEqual({
        kind: "hold",
        reason: "INVOICE_SENSITIVE",
      });
    });

    it("la sensibilité prime même sur une étape forte et un gros montant", () => {
      const decision = decideReminderAction(
        input({ isSensitive: true, amountCents: 2_000_000, stepIsStrongAction: true }),
      );
      expect(decision).toEqual({ kind: "hold", reason: "INVOICE_SENSITIVE" });
    });
  });

  describe("règle montant > 10 000 €", () => {
    it("bloque une relance FORTE au-dessus du seuil (validation humaine)", () => {
      const decision = decideReminderAction(
        input({ amountCents: 1_000_001, stepIsStrongAction: true }),
      );
      expect(decision).toEqual({ kind: "hold", reason: "AMOUNT_THRESHOLD" });
    });

    it("envoie une relance amiable J+1 (non forte) même si le montant dépasse 10 000 €", () => {
      // Règle produit : seules les relances fortes (LRAR, escalade) sont bloquées.
      // Les rappels amiables initiaux (J+1 email, J+8 SMS, J+15 email) passent toujours.
      const decision = decideReminderAction(
        input({ amountCents: 1_250_000, stepIsStrongAction: false }),
      );
      expect(decision).toEqual({ kind: "send" });
    });

    it("n'affecte PAS une relance non forte, quel que soit le montant", () => {
      const decision = decideReminderAction(
        input({ amountCents: 5_000_000, stepIsStrongAction: false }),
      );
      expect(decision).toEqual({ kind: "send" });
    });

    it("laisse passer une relance forte juste sous le seuil (= 10 000 € exactement)", () => {
      const decision = decideReminderAction(
        input({ amountCents: 1_000_000, stepIsStrongAction: true }),
      );
      expect(decision).toEqual({ kind: "send" });
    });

    it("laisse passer une relance forte > seuil si déjà approuvée par un humain", () => {
      const decision = decideReminderAction(
        input({
          amountCents: 2_000_000,
          stepIsStrongAction: true,
          humanValidationStatus: HumanValidationStatus.approved,
        }),
      );
      expect(decision).toEqual({ kind: "send" });
    });
  });
});
