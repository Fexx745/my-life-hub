import { NextResponse } from "next/server";
import { z } from "zod";
import { nowBangkok } from "@/lib/date";
import { toDecimal, toMoneyString } from "@/lib/money";
import { getSessionUser } from "@/modules/auth";
import {
  getFinanceRepository,
  getWalletsWithBalances,
} from "@/modules/finance";
import { checkAndSendBudgetAlert } from "@/modules/line";

const adjustBalanceSchema = z.object({
  actualBalance: z
    .union([z.string(), z.number()])
    .transform((v) => String(v).trim())
    .refine((v) => v !== "" && !Number.isNaN(Number(v)), {
      message: "กรุณาระบุยอดเงินจริงให้ถูกต้อง",
    }),
  mode: z
    .enum(["ADJUST_INITIAL", "CREATE_TRANSACTION"])
    .default("ADJUST_INITIAL"),
  categoryId: z.string().optional(),
  note: z.string().trim().max(200).optional(),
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
  const body = await request.json().catch(() => null);
  const parsed = adjustBalanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const { wallets } = await getWalletsWithBalances(user.id);
  const wallet = wallets.find((w) => w.id === id);
  if (!wallet) {
    return NextResponse.json(
      { error: "ไม่พบบัญชีที่ต้องการปรับยอด" },
      { status: 404 }
    );
  }

  const canManage = wallet.userId === user.id || user.role === "ADMIN";
  if (!canManage) {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์ปรับยอดบัญชีนี้" },
      { status: 403 }
    );
  }

  const actualDec = toDecimal(parsed.data.actualBalance);
  const currentDec = toDecimal(wallet.currentBalance);
  const diffDec = actualDec.minus(currentDec);

  if (diffDec.isZero()) {
    return NextResponse.json({
      ok: true,
      diff: "0.00",
      mode: parsed.data.mode,
      message: "ยอดเงินตรงกันอยู่แล้ว ไม่ต้องปรับยอด",
    });
  }

  const repo = await getFinanceRepository();

  if (parsed.data.mode === "ADJUST_INITIAL") {
    const newInitialDec = toDecimal(wallet.initialBalance).plus(diffDec);
    const updatedWallet = await repo.updateWallet(
      user.id,
      wallet.id,
      { initialBalance: toMoneyString(newInitialDec) },
      user.role === "ADMIN"
    );
    if (!updatedWallet) {
      return NextResponse.json(
        { error: "ไม่สามารถอัปเดตยอดตั้งต้นของบัญชีได้" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      mode: "ADJUST_INITIAL",
      diff: toMoneyString(diffDec),
      wallet: updatedWallet,
    });
  }

  // CREATE_TRANSACTION mode
  const txType = diffDec.greaterThan(0) ? "INCOME" : "EXPENSE";
  const categories = await repo.listCategories(user.id);
  const matchingCategories = categories.filter((c) => c.type === txType);

  const resolvedCategory =
    (parsed.data.categoryId
      ? matchingCategories.find((c) => c.id === parsed.data.categoryId)
      : undefined) ||
    matchingCategories.find((c) => c.name.includes("อื่นๆ")) ||
    matchingCategories[0];

  if (!resolvedCategory) {
    return NextResponse.json(
      { error: "ไม่พบหมวดหมู่สำหรับลงรายการปรับยอด กรุณาสร้างหมวดหมู่ก่อน" },
      { status: 400 }
    );
  }

  const noteText =
    parsed.data.note?.trim() || "ปรับยอดบัญชีให้ตรงกับยอดจริง";

  const transaction = await repo.createTransaction(user.id, {
    categoryId: resolvedCategory.id,
    walletId: wallet.id,
    type: txType,
    amount: toMoneyString(diffDec.abs()),
    note: noteText,
    transactionDate: nowBangkok().toISOString(),
  });

  if (txType === "EXPENSE") {
    await checkAndSendBudgetAlert(user, resolvedCategory.id);
  }

  return NextResponse.json(
    {
      ok: true,
      mode: "CREATE_TRANSACTION",
      diff: toMoneyString(diffDec),
      transaction,
    },
    { status: 201 }
  );
}
