import { randomUUID } from "node:crypto";
import { nowBangkok } from "@/lib/date";
import { getMockStore } from "@/lib/mock-store";
import type { LineGateway, LineOutgoingMessage } from "./line.gateway";

export class MockLineGateway implements LineGateway {
  private record(
    kind: "REPLY" | "PUSH",
    toUserId: string,
    messages: LineOutgoingMessage[]
  ) {
    const store = getMockStore();
    const now = nowBangkok().toISOString();

    for (const msg of messages) {
      store.sentMessages.unshift({
        id: `msg-${randomUUID().slice(0, 8)}`,
        toUserId,
        kind,
        text: msg.type === "text" ? msg.text : msg.altText,
        flexJson: msg.type === "flex" ? msg.contents : undefined,
        createdAt: now,
      });
    }
  }

  async replyMessage(
    _replyToken: string,
    toUserId: string,
    messages: LineOutgoingMessage[]
  ): Promise<void> {
    this.record("REPLY", toUserId, messages);
  }

  async pushMessage(
    _toLineUserId: string,
    toUserId: string,
    messages: LineOutgoingMessage[]
  ): Promise<void> {
    this.record("PUSH", toUserId, messages);
  }
}
