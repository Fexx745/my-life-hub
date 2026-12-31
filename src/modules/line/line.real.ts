import { getEnv } from "@/lib/env";
import type { LineGateway, LineOutgoingMessage } from "./line.gateway";

export class RealLineGateway implements LineGateway {
  private getAccessToken(): string {
    const env = getEnv();
    if (!env.lineChannelAccessToken) {
      throw new Error("LINE_CHANNEL_ACCESS_TOKEN ยังไม่ได้ถูกตั้งค่า");
    }
    return env.lineChannelAccessToken;
  }

  async replyMessage(
    replyToken: string,
    _toUserId: string,
    messages: LineOutgoingMessage[]
  ): Promise<void> {
    const token = this.getAccessToken();
    const res = await fetch("https://api.line.me/v2/bot/message/reply", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        replyToken,
        messages,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`LINE Reply API error (${res.status}): ${text}`);
    }
  }

  async pushMessage(
    toLineUserId: string,
    _toUserId: string,
    messages: LineOutgoingMessage[]
  ): Promise<void> {
    const token = this.getAccessToken();
    const res = await fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        to: toLineUserId,
        messages,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`LINE Push API error (${res.status}): ${text}`);
    }
  }
}
