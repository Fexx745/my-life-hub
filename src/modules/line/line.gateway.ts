export type LineOutgoingMessage =
  | {
      type: "text";
      text: string;
    }
  | {
      type: "flex";
      altText: string;
      contents: Record<string, unknown>;
    };

export interface LineGateway {
  replyMessage(
    replyToken: string,
    toUserId: string,
    messages: LineOutgoingMessage[]
  ): Promise<void>;
  pushMessage(
    toLineUserId: string,
    toUserId: string,
    messages: LineOutgoingMessage[]
  ): Promise<void>;
}
