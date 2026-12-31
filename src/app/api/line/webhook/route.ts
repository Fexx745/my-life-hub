import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { formatThaiMonthYear, nowBangkok } from "@/lib/date";
import { getEnv, isMockMode } from "@/lib/env";
import { formatTHB } from "@/lib/money";
import { getAuthRepository } from "@/modules/auth";
import { getDashboardSummary, getFinanceRepository } from "@/modules/finance";
import {
  buildSummaryFlex,
  checkAndSendBudgetAlert,
  getLineGateway,
} from "@/modules/line";
import { getNotesRepository } from "@/modules/notes";

function verifyLineSignature(rawBody: string, signature: string): boolean {
  const env = getEnv();
  if (!env.lineChannelSecret) return false;

  const expected = createHmac("sha256", env.lineChannelSecret)
    .update(rawBody)
    .digest("base64");

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return timingSafeEqual(sigBuf, expBuf);
}

interface LineWebhookEvent {
  type: string;
  replyToken?: string;
  source?: { userId?: string };
  message?: { type?: string; text?: string };
}

export async function POST(request: Request) {
  const rawBody = await request.text();

  if (!isMockMode()) {
    const signature = request.headers.get("x-line-signature") ?? "";
    if (!verifyLineSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
  }

  let payload: { events?: LineWebhookEvent[] };
  try {
    payload = JSON.parse(rawBody) as { events?: LineWebhookEvent[] };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const events = payload.events ?? [];
  const authRepo = await getAuthRepository();
  const financeRepo = await getFinanceRepository();
  const notesRepo = await getNotesRepository();
  const gateway = getLineGateway();

  for (const event of events) {
    if (
      event.type !== "message" ||
      event.message?.type !== "text" ||
      !event.message.text ||
      !event.source?.userId ||
      !event.replyToken
    ) {
      continue;
    }

    const text = event.message.text.trim();
    const user = await authRepo.findUserByLineUserId(event.source.userId);

    if (!user || user.status !== "ACTIVE") {
      await gateway.replyMessage(event.replyToken, user?.id ?? "unknown", [
        {
          type: "text",
          text: "บัญชีของคุณยังไม่ได้เปิดใช้งาน กรุณาเข้าสู่ระบบผ่านเว็บแอป My Life Hub ก่อนครับ",
        },
      ]);
      continue;
    }

    // Command 1: "สรุป"
    if (text === "สรุป") {
      const summary = await getDashboardSummary(user);
      const flex = buildSummaryFlex(
        "สรุปการเงินรอบบิลปัจจุบัน",
        formatThaiMonthYear(summary.monthYear),
        summary
      );
      await gateway.replyMessage(event.replyToken, user.id, [flex]);
      continue;
    }

    // Command 2: "note <ข้อความ>"
    const noteMatch = text.match(/^note\s+(.+)$/i);
    if (noteMatch) {
      const content = noteMatch[1].trim();
      const title =
        content.length > 40 ? `${content.slice(0, 40)}...` : content;
      await notesRepo.createNote(user.id, {
        title,
        content,
        tags: ["LINE"],
      });
      await gateway.replyMessage(event.replyToken, user.id, [
        { type: "text", text: `บันทึกโน้ตเรียบร้อยแล้ว: "${content}"` },
      ]);
      continue;
    }

    // Command 3: "<ชื่อรายการ> <จำนวนเงิน>" (e.g. "ข้าว 60")
    const expenseMatch = text.match(/^(.+?)\s+(\d+(?:\.\d{1,2})?)$/);
    if (expenseMatch) {
      const itemName = expenseMatch[1].trim();
      const amount = expenseMatch[2];
      const categories = await financeRepo.listCategories(user.id);
      const wallets = await financeRepo.listWallets(user.id);
      const defaultExpCat =
        categories.find((c) => c.type === "EXPENSE" && c.name.includes("อาหาร")) ??
        categories.find((c) => c.type === "EXPENSE") ??
        categories[0];

      if (defaultExpCat) {
        await financeRepo.createTransaction(user.id, {
          categoryId: defaultExpCat.id,
          walletId: wallets[0]?.id ?? null,
          type: "EXPENSE",
          amount,
          note: itemName,
          transactionDate: nowBangkok().toISOString(),
        });

        await checkAndSendBudgetAlert(user, defaultExpCat.id);

        await gateway.replyMessage(event.replyToken, user.id, [
          {
            type: "text",
            text: `บันทึกรายจ่าย "${itemName}" จำนวน ${formatTHB(amount)} (หมวด: ${defaultExpCat.name}) เรียบร้อยแล้ว`,
          },
        ]);
      }
      continue;
    }

    // Fallback help message
    await gateway.replyMessage(event.replyToken, user.id, [
      {
        type: "text",
        text: 'คำสั่งที่รองรับ:\n• พิมพ์ "สรุป" เพื่อดูสรุปการเงิน\n• พิมพ์ "<ชื่อรายการ> <จำนวนเงิน>" เช่น "ข้าว 60" เพื่อจดรายจ่ายด่วน\n• พิมพ์ "note <ข้อความ>" เพื่อจดโน้ต',
      },
    ]);
  }

  return NextResponse.json({ ok: true });
}
