"use client";

import * as React from "react";
import {
  Send,
  Play,
  RefreshCw,
  MessageSquareCode,
  FlaskConical,
} from "lucide-react";
import { toast } from "sonner";
import { formatThaiDateTime } from "@/lib/date";
import type { MockLineMessage } from "@/lib/mock-store";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { dispatchFinanceUpdated } from "@/components/finance/quick-add-drawer";

const QUICK_COMMANDS = ["สรุป", "ข้าว 60", "กาแฟ 85", "note ซื้อนมโอ๊ต"];

export function LinePreviewClient() {
  const { user } = useSession();
  const [command, setCommand] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [runningCron, setRunningCron] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<MockLineMessage[]>([]);

  const fetchMessages = React.useCallback(async () => {
    const res = await fetch("/api/dev/line-messages", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { sentMessages: MockLineMessage[] };
      setMessages(data.sentMessages);
    }
  }, []);

  React.useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  async function sendWebhookCommand(text: string) {
    if (!text.trim() || !user) return;
    setSending(true);
    try {
      const res = await fetch("/api/line/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          events: [
            {
              type: "message",
              replyToken: `mock-reply-${Date.now()}`,
              source: { userId: user.lineUserId },
              message: { type: "text", text: text.trim() },
            },
          ],
        }),
      });

      if (!res.ok) {
        toast.error("ส่งคำสั่งเข้า Webhook ไม่สำเร็จ");
        return;
      }

      setCommand("");
      dispatchFinanceUpdated();
      await fetchMessages();
      toast.success(`ส่งคำสั่ง "${text.trim()}" เรียบร้อยแล้ว`);
    } finally {
      setSending(false);
    }
  }

  async function triggerCron(
    endpoint:
      | "/api/cron/monthly-summary"
      | "/api/cron/weekly-summary"
      | "/api/cron/subscription-reminder",
    label: string
  ) {
    setRunningCron(endpoint);
    try {
      const res = await fetch(endpoint, { method: "POST" });
      const data = (await res.json()) as { sentCount?: number; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? `ยิง ${label} ไม่สำเร็จ`);
        return;
      }
      await fetchMessages();
      if ((data.sentCount ?? 0) === 0) {
        toast.info(`${label}: ไม่มีการส่งเพิ่ม (กันส่งซ้ำแล้วหรือไม่มีรายการเข้าเงื่อนไข)`);
      } else {
        toast.success(`${label}: ส่งข้อความสำเร็จ ${data.sentCount} รายการ`);
      }
    } finally {
      setRunningCron(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <MessageSquareCode className="size-6" />
            LINE Mock Preview
          </h1>
          <p className="text-sm text-muted-foreground">
            ทดสอบพิมพ์คำสั่งเข้า Webhook, ยิง Cron Jobs และดู Flex Message JSON จำลอง
          </p>
        </div>
        <Badge variant="secondary" className="gap-1 self-start sm:self-auto">
          <FlaskConical className="size-3.5" />
          เฉพาะโหมด Mock
        </Badge>
      </div>

      {/* Chat Simulator */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">กล่องแชทจำลอง (LINE Webhook)</CardTitle>
          <CardDescription>
            ส่งข้อความในนามบัญชี <strong>{user?.displayName}</strong> (
            <code>{user?.lineUserId}</code>)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_COMMANDS.map((cmd) => (
              <Button
                key={cmd}
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-7"
                disabled={sending}
                onClick={() => sendWebhookCommand(cmd)}
              >
                {cmd}
              </Button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendWebhookCommand(command);
            }}
            className="flex gap-2"
          >
            <Input
              placeholder='พิมพ์คำสั่ง เช่น "สรุป", "ข้าว 60", หรือ "note ซื้อของ"...'
              value={command}
              onChange={(e) => setCommand(e.target.value)}
            />
            <Button type="submit" disabled={sending} className="gap-1.5">
              <Send className="size-4" />
              ส่ง
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Cron Triggers */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">ทดสอบยิง Cron Endpoints</CardTitle>
          <CardDescription>
            ระบบจะเช็ก NotificationLog เพื่อป้องกันการส่งแจ้งเตือนซ้ำในรอบเดียวกัน
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={runningCron !== null}
            onClick={() =>
              triggerCron("/api/cron/monthly-summary", "สรุปรายเดือน")
            }
          >
            <Play className="size-3.5" />
            สรุปรายเดือน
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={runningCron !== null}
            onClick={() =>
              triggerCron("/api/cron/weekly-summary", "สรุปรายสัปดาห์")
            }
          >
            <Play className="size-3.5" />
            สรุปรายสัปดาห์
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={runningCron !== null}
            onClick={() =>
              triggerCron("/api/cron/subscription-reminder", "เตือนค่ารายเดือน")
            }
          >
            <Play className="size-3.5" />
            เตือนค่ารายเดือน
          </Button>
        </CardContent>
      </Card>

      {/* Sent Messages History */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">
              ประวัติข้อความจาก LINE Mock ({messages.length})
            </CardTitle>
            <CardDescription>
              ข้อความ Reply / Push และ Flex Message JSON ที่ถูกบันทึกใน Mock Store
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="รีเฟรช"
            onClick={fetchMessages}
          >
            <RefreshCw className="size-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {messages.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              ยังไม่มีข้อความในประวัติ ลองส่งคำสั่งด้านบนดูครับ
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className="rounded-lg border border-border p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={msg.kind === "REPLY" ? "default" : "secondary"}
                    >
                      {msg.kind}
                    </Badge>
                    <span className="text-muted-foreground">
                      ถึง: {msg.toUserId}
                    </span>
                  </div>
                  <span className="text-muted-foreground">
                    {formatThaiDateTime(msg.createdAt)}
                  </span>
                </div>
                {msg.text && (
                  <p className="text-sm whitespace-pre-line">{msg.text}</p>
                )}
                {msg.flexJson && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-primary font-medium">
                      ดู Flex Message JSON
                    </summary>
                    <pre className="mt-2 p-2.5 rounded-md bg-muted overflow-x-auto text-[11px] font-mono">
                      {JSON.stringify(msg.flexJson, null, 2)}
                    </pre>
                  </details>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
