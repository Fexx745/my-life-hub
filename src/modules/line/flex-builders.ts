import { formatTHB } from "@/lib/money";
import type { LineOutgoingMessage } from "./line.gateway";

export function buildSummaryFlex(
  title: string,
  subtitle: string,
  data: {
    totalIncome: string;
    totalExpense: string;
    netBalance: string;
  }
): LineOutgoingMessage {
  return {
    type: "flex",
    altText: `${title}: รายรับ ${formatTHB(data.totalIncome)} | รายจ่าย ${formatTHB(data.totalExpense)}`,
    contents: {
      type: "bubble",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#171717",
        contents: [
          {
            type: "text",
            text: title,
            color: "#ffffff",
            weight: "bold",
            size: "md",
          },
          {
            type: "text",
            text: subtitle,
            color: "#a3a3a3",
            size: "xs",
            margin: "xs",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          {
            type: "box",
            layout: "horizontal",
            contents: [
              { type: "text", text: "รายรับรวม", size: "sm", color: "#555555" },
              {
                type: "text",
                text: formatTHB(data.totalIncome),
                size: "sm",
                weight: "bold",
                color: "#10b981",
                align: "end",
              },
            ],
          },
          {
            type: "box",
            layout: "horizontal",
            contents: [
              { type: "text", text: "รายจ่ายรวม", size: "sm", color: "#555555" },
              {
                type: "text",
                text: formatTHB(data.totalExpense),
                size: "sm",
                weight: "bold",
                color: "#f43f5e",
                align: "end",
              },
            ],
          },
          { type: "separator", margin: "md" },
          {
            type: "box",
            layout: "horizontal",
            margin: "md",
            contents: [
              {
                type: "text",
                text: "คงเหลือสุทธิ",
                size: "sm",
                weight: "bold",
              },
              {
                type: "text",
                text: formatTHB(data.netBalance, { showSign: true }),
                size: "md",
                weight: "bold",
                align: "end",
              },
            ],
          },
        ],
      },
    },
  };
}

export function buildBudgetAlertFlex(
  categoryName: string,
  spentAmount: string,
  limitAmount: string,
  percent: number
): LineOutgoingMessage {
  const isExceeded = percent >= 100;
  const headerColor = isExceeded ? "#e11d48" : "#d97706";
  const title = isExceeded
    ? `งบหมวด "${categoryName}" เกิน 100% แล้ว!`
    : `งบหมวด "${categoryName}" แตะ ${percent}% แล้ว`;

  return {
    type: "flex",
    altText: `แจ้งเตือนงบประมาณ: ${title} (${formatTHB(spentAmount)} / ${formatTHB(limitAmount)})`,
    contents: {
      type: "bubble",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: headerColor,
        contents: [
          {
            type: "text",
            text: "แจ้งเตือนงบประมาณ",
            color: "#ffffff",
            weight: "bold",
            size: "md",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          { type: "text", text: title, weight: "bold", wrap: true, size: "sm" },
          {
            type: "text",
            text: `ใช้ไปแล้ว ${formatTHB(spentAmount)} จากงบ ${formatTHB(limitAmount)} (${percent}%)`,
            size: "xs",
            color: "#555555",
            wrap: true,
          },
        ],
      },
    },
  };
}

export function buildSubscriptionReminderFlex(
  name: string,
  amount: string,
  dueDay: number,
  daysLeft: number
): LineOutgoingMessage {
  const whenText =
    daysLeft === 0 ? "ตัดรอบวันนี้" : `จะตัดรอบในอีก ${daysLeft} วัน (วันที่ ${dueDay})`;

  return {
    type: "flex",
    altText: `เตือนค่ารายเดือน: ${name} ${formatTHB(amount)} (${whenText})`,
    contents: {
      type: "bubble",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#2563eb",
        contents: [
          {
            type: "text",
            text: "แจ้งเตือนค่ารายเดือน",
            color: "#ffffff",
            weight: "bold",
            size: "md",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          { type: "text", text: name, weight: "bold", size: "md" },
          {
            type: "text",
            text: `ยอดเรียกเก็บ ${formatTHB(amount)}`,
            size: "sm",
            color: "#171717",
          },
          {
            type: "text",
            text: whenText,
            size: "xs",
            color: "#555555",
          },
        ],
      },
    },
  };
}

export function buildNoteReminderFlex(
  title: string,
  content: string,
  remindAtLabel: string
): LineOutgoingMessage {
  const safeContent = content.trim()
    ? content.trim().slice(0, 300)
    : "ไม่มีรายละเอียดเพิ่มเติม";

  return {
    type: "flex",
    altText: `เตือนความจำ: ${title}`,
    contents: {
      type: "bubble",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#4f46e5",
        contents: [
          {
            type: "text",
            text: "เตือนความจำ (My Life Hub)",
            color: "#ffffff",
            weight: "bold",
            size: "sm",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          {
            type: "text",
            text: title,
            weight: "bold",
            size: "md",
            wrap: true,
          },
          {
            type: "text",
            text: safeContent,
            size: "sm",
            color: "#333333",
            wrap: true,
          },
          {
            type: "text",
            text: `กำหนดเตือน: ${remindAtLabel}`,
            size: "xs",
            color: "#666666",
            margin: "md",
          },
        ],
      },
    },
  };
}
