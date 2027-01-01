import { NextResponse } from "next/server";
import { z } from "zod";
import { formatTHB, toDecimal } from "@/lib/money";
import { getSessionUser } from "@/modules/auth";
import { getFinanceRepository, getWalletsWithBalances } from "@/modules/finance";
import { checkAndSendBudgetAlert } from "@/modules/line";

const updateTransactionSchema = z.object({
  categoryId: z.string().min(1).optional(),
  walletId: z.string().nullable().optional(),
  toWalletId: z.string().nullable().optional(),
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]).optional(),
  amount: z
    .union([z.string(), z.number()])
    .transform((v) => String(v))
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
      message: "จำนวนเงินต้องมากกว่า 0",
    })
    .optional(),
  note: z.string().max(300).nullable().optional(),
  transactionDate: z.string().min(1).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateTransactionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getFinanceRepository();
  const existing = await repo.getTransactionById(user.id, id);
  if (!existing) {
    return NextResponse.json(
      { error: "ไม่พบรายการที่ต้องการแก้ไข" },
      { status: 404 }
    );
  }

  const nextType = parsed.data.type ?? existing.type;
  const nextWalletId =
    parsed.data.walletId !== undefined ? parsed.data.walletId : existing.walletId;
  const nextToWalletId =
    parsed.data.toWalletId !== undefined
      ? parsed.data.toWalletId
      : existing.toWalletId;
  const nextAmount = parsed.data.amount ?? existing.amount;

  if (nextType === "TRANSFER") {
    if (!nextWalletId || !nextToWalletId) {
      return NextResponse.json(
        { error: "กรุณาเลือกทั้งบัญชีต้นทางและบัญชีปลายทาง" },
        { status: 400 }
      );
    }
    if (nextWalletId === nextToWalletId) {
      return NextResponse.json(
        { error: "บัญชีต้นทางและปลายทางต้องไม่ซ้ำกัน" },
        { status: 400 }
      );
    }

    const { wallets } = await getWalletsWithBalances(user.id);
    const source = wallets.find((w) => w.id === nextWalletId);
    const dest = wallets.find((w) => w.id === nextToWalletId);
    if (!source || !dest) {
      return NextResponse.json(
        { error: "ไม่พบบัญชีต้นทางหรือปลายทางในระบบของคุณ" },
        { status: 400 }
      );
    }

    // Add back the original transaction's deduction if it previously deducted from this same source wallet
    let availableDec = toDecimal(source.currentBalance);
    if (
      (existing.type === "TRANSFER" || existing.type === "EXPENSE") &&
      existing.walletId === nextWalletId
    ) {
      availableDec = availableDec.plus(toDecimal(existing.amount));
    }

    if (toDecimal(nextAmount).greaterThan(availableDec)) {
      return NextResponse.json(
        {
          error: `ยอดเงินใน "${source.name}" ไม่เพียงพอ (คงเหลือที่ใช้ได้ ${formatTHB(availableDec)})`,
        },
        { status: 400 }
      );
    }
  }

  const updated = await repo.updateTransaction(user.id, id, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: "ไม่พบรายการที่ต้องการแก้ไข" }, { status: 404 });
  }

  if (updated.type === "EXPENSE") {
    await checkAndSendBudgetAlert(user, updated.categoryId);
  }

  return NextResponse.json({ transaction: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { id } = await context.params;
  const repo = await getFinanceRepository();
  const deleted = await repo.deleteTransaction(user.id, id);
  if (!deleted) {
    return NextResponse.json({ error: "ไม่พบรายการที่ต้องการลบ" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
