import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";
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
