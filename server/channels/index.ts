import { emailService } from "./email";
import { smsService } from "./sms";
import { lrarService } from "./lrar";
import { type ChannelKind, type MessageSender } from "./types";

/** Registre des canaux mockés, indexé par type. */
export const channelRegistry: Record<ChannelKind, MessageSender> = {
  email: emailService,
  sms: smsService,
  lrar: lrarService,
};

export function getSender(channel: ChannelKind): MessageSender {
  return channelRegistry[channel];
}

export * from "./types";
export { emailService, smsService, lrarService };
