/** Ports des canaux de communication (email / SMS / LRAR). */

export type ChannelKind = "email" | "sms" | "lrar";

export interface ChannelMessage {
  /** Destinataire : email, numéro de téléphone ou adresse postale selon le canal. */
  to: string;
  subject?: string;
  body: string;
  templateKey: string;
  invoiceReference: string;
}

export interface DeliveryResult {
  providerRef: string;
  /** true = aucun envoi réel (mode sandbox). */
  simulated: boolean;
  sentAt: Date;
  channel: ChannelKind;
}

export interface SendOptions {
  /** En sandbox, aucun message réel n'est émis. */
  sandbox: boolean;
}

/**
 * Contrat d'un canal d'envoi. Les implémentations MVP sont des mocks :
 * elles n'émettent jamais de message réel.
 */
export interface MessageSender {
  readonly channel: ChannelKind;
  send(message: ChannelMessage, options: SendOptions): Promise<DeliveryResult>;
}
