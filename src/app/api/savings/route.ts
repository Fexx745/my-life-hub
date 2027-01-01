import { NextResponse } from "next/server";
import { z } from "zod";
import { toDecimal, toMoneyString } from "@/lib/money";
import { getSessionUser } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";
import { getSavingsRepository, getSavingsSummary } from "@/modules/savings";

const createSavingSchema = z.object({
  monthYear: z.string().regex(/^\d{4}-\d{2}$/, "รูปแบบเดือนไม่ถูกต้อง"),
  kind: z.enum(["DEPOSIT", "WITHDRAW"]).default("DEPOSIT"),
  title: z.string().trim().min(1, "กรุณาระบุชื่อรายการเงินเก็บ").max(120),
  amount: z
    .union([z.string(), z.number()])
    .transform((v) => String(v))
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
      message: "จำนวนเงินต้องมากกว่า 0",
    }),
  note: z.string().max(300).nullable().optional(),
  savedDate: z.string().min(1, "กรุณาระบุวันที่"),
  addAsIncome: z.boolean().optional(),
  walletId: z.string().nullable().optional(),
});

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const monthYear = searchParams.get("monthYear") ?? undefined;
  const summary = await getSavingsSummary(user, monthYear);
  return NextResponse.json(summary);
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSavingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const { kind, addAsIncome, walletId, ...rest } = parsed.data;
  const signedAmount =
    kind === "WITHDRAW"
      ? toMoneyString(toDecimal(rest.amount).neg())
      : toMoneyString(rest.amount);

  const repo = await getSavingsRepository();
  const entry = await repo.createSaving(user.id, {
    ...rest,
    amount: signedAmount,
  });

  // Optionally also record as INCOME in Finance (useful when pulling from previous months' cumulative savings)
  if (kind === "WITHDRAW" && addAsIncome) {
    const financeRepo = await getFinanceRepository();
    const categories = await financeRepo.listCategories(user.id);
    const incomeCat =
      categories.find(
        (c) => c.type === "INCOME" && c.name.includes("อื่นๆ")
      ) ??
      categories.find((c) => c.type === "INCOME") ??
      categories[0];

    if (incomeCat) {
      await financeRepo.createTransaction(user.id, {
        categoryId: incomeCat.id,
        walletId: walletId ?? null,
        type: "INCOME",
        amount: toMoneyString(rest.amount),
        note: `ถอนจากเงินเก็บ: ${rest.title}`,
        transactionDate: rest.savedDate,
      });
    }
  }

  return NextResponse.json({ entry }, { status: 201 });
}
