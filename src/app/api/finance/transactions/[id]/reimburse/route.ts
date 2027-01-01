import { NextResponse } from "next/server";
import { z } from "zod";
import { nowBangkok } from "@/lib/date";
import { formatTHB, subMoney, toDecimal, toMoneyString } from "@/lib/money";
import { getSessionUser } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";

const reimburseSchema = z.object({
  mode: z.enum(["reduce_expense", "add_income"]),
  amount: z
    .union([z.string(), z.number()])
    .transform((v) => String(v))
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
      message: "ยอดที่เพื่อนโอนคืนต้องมากกว่า 0",
    }),
  walletId: z.string().nullable().optional(),
  categoryId: z.string().min(1).optional(),
  note: z.string().max(200).optional(),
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
  const parsed = reimburseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getFinanceRepository();
  const original = await repo.getTransactionById(user.id, id);
  if (!original || original.type !== "EXPENSE") {
    return NextResponse.json(
      { error: "ไม่พบรายการรายจ่ายที่ต้องการ" },
      { status: 404 }
    );
  }

  const { mode, amount, walletId, categoryId, note } = parsed.data;
  const reimburseDec = toDecimal(amount);
  const originalDec = toDecimal(original.amount);

  if (mode === "reduce_expense") {
    const newAmountDec = subMoney(originalDec, reimburseDec);
    if (newAmountDec.lessThanOrEqualTo(0)) {
      return NextResponse.json(
        {
          error:
            "ยอดที่เพื่อนโอนคืนต้องน้อยกว่ายอดบิลเดิม (หากเพื่อนคืนเต็มจำนวน ให้ลบรายการนี้แทน)",
        },
        { status: 400 }
      );
    }

    const suffix = `(เดิม ${formatTHB(originalDec, { decimals: 0 })} เพื่อนโอนคืน ${formatTHB(reimburseDec, { decimals: 0 })}${note?.trim() ? ` - ${note.trim()}` : ""})`;
    const nextNote = original.note ? `${original.note} ${suffix}` : suffix;

    const updated = await repo.updateTransaction(user.id, id, {
      amount: toMoneyString(newAmountDec),
      note: nextNote,
    });

    return NextResponse.json({
      ok: true,
      mode,
      transaction: updated,
    });
  }

  // mode === "add_income"
  const categories = await repo.listCategories(user.id);
  const selectedIncomeCat = categoryId
    ? categories.find((c) => c.id === categoryId)
    : undefined;
  const incomeCat =
    selectedIncomeCat ??
    categories.find((c) => c.type === "INCOME" && c.name.includes("อื่นๆ")) ??
    categories.find((c) => c.type === "INCOME") ??
    categories[0];

  if (!incomeCat) {
    return NextResponse.json(
      { error: "ไม่พบหมวดหมู่รายรับในระบบ" },
      { status: 400 }
    );
  }

  const baseTitle =
    original.note ||
    categories.find((c) => c.id === original.categoryId)?.name ||
    "บิลร่วมกัน";
  const incomeNote = note?.trim()
    ? `เพื่อนโอนคืน (${baseTitle}): ${note.trim()}`
    : `เพื่อนโอนคืน: ${baseTitle}`;

  const created = await repo.createTransaction(user.id, {
    categoryId: incomeCat.id,
    walletId: walletId ?? original.walletId ?? null,
    type: "INCOME",
    amount: toMoneyString(reimburseDec),
    note: incomeNote,
    transactionDate: nowBangkok().toISOString(),
  });

  return NextResponse.json({
    ok: true,
    mode,
    transaction: created,
  });
}
