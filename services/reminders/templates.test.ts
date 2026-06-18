import { describe, it, expect } from "vitest";
import { ReminderChannel, ReminderTone } from "@/lib/generated/prisma/client";
import { buildReminderContent } from "./templates";
import { type StepLite } from "./schedule";

function step(overrides: Partial<StepLite> = {}): StepLite {
  return {
    id: "s",
    order: 1,
    offsetDays: 1,
    channel: ReminderChannel.email,
    tone: ReminderTone.friendly,
    label: "Relance",
    templateKey: "k",
    isStrongAction: false,
    ...overrides,
  };
}

const ctx = {
  debtorName: "Atelier Martin",
  invoiceReference: "INV-001",
  amountCents: 120000,
  currency: "EUR",
  dueDateIso: "2026-02-10",
};

describe("buildReminderContent", () => {
  it("email amiable : sujet rappel + montant et référence", () => {
    const c = buildReminderContent(step({ tone: ReminderTone.friendly }), ctx);
    expect(c.subject).toContain("INV-001");
    expect(c.body).toContain("Atelier Martin");
    expect(c.body).toMatch(/1\s?200,00/); // montant FR, espace insécable toléré
  });

  it("email ferme : ton plus directif", () => {
    const c = buildReminderContent(step({ tone: ReminderTone.firm }), ctx);
    expect(c.subject.toLowerCase()).toContain("retard");
    expect(c.body).toContain("sous 8 jours");
  });

  it("SMS : message court, sans sujet", () => {
    const c = buildReminderContent(step({ channel: ReminderChannel.sms, tone: ReminderTone.neutral }), ctx);
    expect(c.subject).toBe("");
    expect(c.body).toContain("INV-001");
    expect(c.body.length).toBeLessThan(320);
  });

  it("LRAR : mise en demeure formelle", () => {
    const c = buildReminderContent(step({ channel: ReminderChannel.lrar, tone: ReminderTone.formal }), ctx);
    expect(c.subject.toLowerCase()).toContain("mise en demeure");
    expect(c.body.toLowerCase()).toContain("recommand");
  });
});
