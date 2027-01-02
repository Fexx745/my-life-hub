import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentMonthYear, nowBangkok } from "@/lib/date";
import { getSessionUser } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";
import { checkAndSendBudgetAlert } from "@/modules/line";

const paySubscriptionSchema = z.object({
  walletId: z.string().nullable().optional(),
  categoryId: z.string().optional(),
  amount: z
    .union([z.string(), z.number()])
    .transform((v) => String(v).trim())
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
      message: "จำนวนเงินที่จ่ายต้องมากกว่า 0",
    })
    .optional(),
  note: z.string().trim().max(200).optional(),
  markOnly: z.boolean().optional(),
  monthYear: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "รูปแบบเดือนไม่ถูกต้อง")
    .optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const parsed = paySubscriptionSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getFinanceRepository();
  const [subscriptions, categories, wallets] = await Promise.all([
    repo.listSubscriptions(user.id),
    repo.listCategories(user.id),
    repo.listWallets(user.id),
  ]);

  const sub = subscriptions.find((s) => s.id === id);
  if (!sub) {
    return NextResponse.json(
      { error: "ไม่พบรายการค่ารายเดือน" },
      { status: 404 }
    );
  }

  const monthYear =
    parsed.data.monthYear || getCurrentMonthYear(user.billingCycleDay);

  if (sub.lastPaidMonth === monthYear) {
    return NextResponse.json(
      { error: "รายการนี้จ่ายรอบเดือนนี้ไปแล้ว" },
      { status: 400 }
    );
  }

  if (parsed.data.markOnly) {
    const updatedSubscription = await repo.updateSubscription(user.id, sub.id, {
      lastPaidMonth: monthYear,
    });
    return NextResponse.json({
      ok: true,
      markOnly: true,
      subscription: updatedSubscription,
    });
  }

  const walletId = parsed.data.walletId || null;
  if (walletId && !wallets.some((w) => w.id === walletId)) {
    return NextResponse.json(
      { error: "ไม่พบบัญชีธนาคารที่เลือก" },
      { status: 400 }
    );
  }

  const expenseCategories = categories.filter((c) => c.type === "EXPENSE");
  const resolvedCategory =
    (parsed.data.categoryId
      ? expenseCategories.find((c) => c.id === parsed.data.categoryId)
      : undefined) ||
    (sub.categoryId
      ? expenseCategories.find((c) => c.id === sub.categoryId)
      : undefined) ||
    expenseCategories.find(
      (c) => c.name.includes("บิล") || c.name.includes("ที่อยู่อาศัย")
    ) ||
    expenseCategories[0];

  if (!resolvedCategory) {
    return NextResponse.json(
      { error: "ไม่พบหมวดหมู่รายจ่าย กรุณาสร้างหมวดหมู่ก่อน" },
      { status: 400 }
    );
  }

  const actualAmount = parsed.data.amount || sub.amount;
  const extraNote = parsed.data.note?.trim();
  const finalNote = extraNote
    ? `ค่ารายเดือน: ${sub.name} (${extraNote})`
    : `ค่ารายเดือน: ${sub.name}`;

  const transaction = await repo.createTransaction(user.id, {
    categoryId: resolvedCategory.id,
    walletId,
    type: "EXPENSE",
    amount: actualAmount,
    note: finalNote,
    transactionDate: nowBangkok().toISOString(),
  });

  const updatedSubscription = await repo.updateSubscription(user.id, sub.id, {
    lastPaidMonth: monthYear,
  });

  await checkAndSendBudgetAlert(user, resolvedCategory.id);

  return NextResponse.json(
    {
      ok: true,
      transaction,
      subscription: updatedSubscription,
    },
    { status: 201 }
  );
}
