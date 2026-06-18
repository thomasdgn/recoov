import { randomUUID } from "node:crypto";
import { type ChannelMessage, type DeliveryResult, type MessageSender, type SendOptions } from "./types";

/** Service SMS mocké — n'envoie jamais de vrai SMS. */
class MockSmsService implements MessageSender {
  readonly channel = "sms" as const;

  async send(message: ChannelMessage, options: SendOptions): Promise<DeliveryResult> {
    if (!options.sandbox) {
      throw new Error(
        "SmsService : mode 'live' non implémenté (MVP en sandbox uniquement, aucun envoi réel autorisé).",
      );
    }
    const providerRef = `mock-sms-${randomUUID()}`;
    console.info(
      `[SmsService][SANDBOX] → ${message.to} | facture ${message.invoiceReference} (aucun envoi réel)`,
    );
    return { providerRef, simulated: true, sentAt: new Date(), channel: this.channel };
  }
}

export const smsService = new MockSmsService();
