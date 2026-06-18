import { randomUUID } from "node:crypto";
import { type ChannelMessage, type DeliveryResult, type MessageSender, type SendOptions } from "./types";

/** Service email mocké — n'envoie jamais de vrai email. */
class MockEmailService implements MessageSender {
  readonly channel = "email" as const;

  async send(message: ChannelMessage, options: SendOptions): Promise<DeliveryResult> {
    if (!options.sandbox) {
      throw new Error(
        "EmailService : mode 'live' non implémenté (MVP en sandbox uniquement, aucun envoi réel autorisé).",
      );
    }
    const providerRef = `mock-email-${randomUUID()}`;
    console.info(
      `[EmailService][SANDBOX] → ${message.to} | sujet: "${message.subject ?? ""}" | facture ${message.invoiceReference} (aucun envoi réel)`,
    );
    return { providerRef, simulated: true, sentAt: new Date(), channel: this.channel };
  }
}

export const emailService = new MockEmailService();
