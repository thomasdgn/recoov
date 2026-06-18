import { describe, it, expect } from "vitest";
import { ReminderChannel, ReminderTone } from "@/lib/generated/prisma/client";
import { computeNextReminderStep, addDays, type StepLite } from "./schedule";

const STEPS: StepLite[] = [
  { id: "s1", order: 1, offsetDays: 1, channel: ReminderChannel.email, tone: ReminderTone.friendly, label: "J+1", templateKey: "t1", isStrongAction: false },
  { id: "s2", order: 2, offsetDays: 8, channel: ReminderChannel.sms, tone: ReminderTone.neutral, label: "J+8", templateKey: "t2", isStrongAction: false },
  { id: "s3", order: 3, offsetDays: 15, channel: ReminderChannel.email, tone: ReminderTone.firm, label: "J+15", templateKey: "t3", isStrongAction: false },
  { id: "s4", order: 4, offsetDays: 45, channel: ReminderChannel.lrar, tone: ReminderTone.formal, label: "J+45", templateKey: "t4", isStrongAction: true },
];

const DUE = new Date("2026-01-01T00:00:00.000Z");

describe("computeNextReminderStep", () => {
  it("retourne la 1re étape, due à J+1 après l'échéance", () => {
    const next = computeNextReminderStep({ dueDate: DUE, now: addDays(DUE, 2), steps: STEPS, consumedStepIds: new Set() });
    expect(next?.step.id).toBe("s1");
    expect(next?.dueNow).toBe(true);
  });

  it("la première étape n'est pas encore due le jour de l'échéance", () => {
    const next = computeNextReminderStep({ dueDate: DUE, now: DUE, steps: STEPS, consumedStepIds: new Set() });
    expect(next?.step.id).toBe("s1");
    expect(next?.dueNow).toBe(false);
  });

  it("passe à l'étape suivante non consommée", () => {
    const next = computeNextReminderStep({ dueDate: DUE, now: addDays(DUE, 10), steps: STEPS, consumedStepIds: new Set(["s1"]) });
    expect(next?.step.id).toBe("s2");
    expect(next?.dueNow).toBe(true);
  });

  it("retourne la LRAR (J+45) en dernier", () => {
    const next = computeNextReminderStep({
      dueDate: DUE,
      now: addDays(DUE, 50),
      steps: STEPS,
      consumedStepIds: new Set(["s1", "s2", "s3"]),
    });
    expect(next?.step.id).toBe("s4");
    expect(next?.step.channel).toBe(ReminderChannel.lrar);
  });

  it("retourne null quand toutes les étapes sont consommées", () => {
    const next = computeNextReminderStep({
      dueDate: DUE,
      now: addDays(DUE, 100),
      steps: STEPS,
      consumedStepIds: new Set(["s1", "s2", "s3", "s4"]),
    });
    expect(next).toBeNull();
  });
});
