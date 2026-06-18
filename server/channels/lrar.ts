import { randomUUID } from "node:crypto";
import { type ChannelMessage, type DeliveryResult, type MessageSender, type SendOptions } from "./types";

/** Service LRAR (lettre recommandée AR) mocké — n'émet jamais de vrai courrier. */
class MockLrarService implements MessageSender {
  readonly channel = "lrar" as const;

  async send(message: ChannelMessage, options: SendOptions): Promise<DeliveryResult> {
    if (!options.sandbox) {
      throw new Error(
        "LrarService : mode 'live' non implémenté (MVP en sandbox uniquement, aucun courrier réel autorisé).",
      );
    }
    const providerRef = `mock-lrar-${randomUUID()}`;
    console.info(
      `[LrarService][SANDBOX] → ${message.to} | facture ${message.invoiceReference} (aucun courrier réel)`,
    );
    return { providerRef, simulated: true, sentAt: new Date(), channel: this.channel };
  }
}

export const lrarService = new MockLrarService();
