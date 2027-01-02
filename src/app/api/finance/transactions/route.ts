import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getBillingCycleRange,
  getCurrentMonthYear,
  getMonthYearForDate,
} from "@/lib/date";
import { formatTHB, toDecimal, toMoneyString } from "@/lib/money";
import { getSessionUser } from "@/modules/auth";
import {
  enrichTransactions,
  getFinanceRepository,
  getWalletsWithBalances,
  type TransactionType,
  type WalletWithBalance,
} from "@/modules/finance";
import { checkAndSendBudgetAlert } from "@/modules/line";
import { getSavingsRepository } from "@/modules/savings";

const createTransactionSchema = z.object({
  categoryId: z.string().min(1, "กรุณาเลือกหมวดหมู่"),
  walletId: z.string().nullable().optional(),
  toWalletId: z.string().nullable().optional(),
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
  amount: z
    .union([z.string(), z.number()])
    .transform((v) => String(v))
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
      message: "จำนวนเงินต้องมากกว่า 0",
    }),
  note: z.string().max(300).nullable().optional(),
  transactionDate: z.string().min(1, "กรุณาระบุวันที่"),
});

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const monthYear =
    searchParams.get("monthYear") || getCurrentMonthYear(user.billingCycleDay);
  const categoryId = searchParams.get("categoryId") || undefined;
  const typeParam = searchParams.get("type") as TransactionType | null;
  const q = searchParams.get("q") || undefined;

  const { start, end } = getBillingCycleRange(monthYear, user.billingCycleDay);

  const repo = await getFinanceRepository();
  const [categories, wallets, transactions] = await Promise.all([
    repo.listCategories(user.id),
    repo.listWallets(user.id),
    repo.listTransactions(user.id, {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      categoryId,
      type:
        typeParam && ["INCOME", "EXPENSE", "TRANSFER"].includes(typeParam)
          ? typeParam
          : undefined,
      q,
    }),
  ]);

  return NextResponse.json({
    monthYear,
    transactions: enrichTransactions(transactions, categories, wallets),
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createTransactionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลรายการไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getFinanceRepository();
  let transferSource: WalletWithBalance | undefined;
  let transferDest: WalletWithBalance | undefined;

  if (parsed.data.type === "TRANSFER") {
    const { walletId, toWalletId, amount } = parsed.data;
    if (!walletId || !toWalletId) {
      return NextResponse.json(
        { error: "กรุณาเลือกทั้งบัญชีต้นทางและบัญชีปลายทาง" },
        { status: 400 }
      );
    }
    if (walletId === toWalletId) {
      return NextResponse.json(
        { error: "บัญชีต้นทางและปลายทางต้องไม่ซ้ำกัน" },
        { status: 400 }
      );
    }

    const { wallets } = await getWalletsWithBalances(user.id);
    transferSource = wallets.find((w) => w.id === walletId);
    transferDest = wallets.find((w) => w.id === toWalletId);
    if (!transferSource || !transferDest) {
      return NextResponse.json(
        { error: "ไม่พบบัญชีต้นทางหรือปลายทางในระบบของคุณ" },
        { status: 400 }
      );
    }

    const amountDec = toDecimal(amount);
    const sourceBalDec = toDecimal(transferSource.currentBalance);
    if (amountDec.greaterThan(sourceBalDec)) {
      return NextResponse.json(
        {
          error: `ยอดเงินใน "${transferSource.name}" ไม่เพียงพอ (คงเหลือ ${formatTHB(sourceBalDec)})`,
        },
        { status: 400 }
      );
    }
  }

  const created = await repo.createTransaction(user.id, parsed.data);
  let syncedSaving: "DEPOSIT" | "WITHDRAW" | null = null;

  if (
    created.type === "TRANSFER" &&
    transferSource &&
    transferDest &&
    transferSource.isSavings !== transferDest.isSavings
  ) {
    const savingsRepo = await getSavingsRepository();
    const txMonthYear = getMonthYearForDate(
      created.transactionDate,
      user.billingCycleDay
    );
    const isDeposit = !transferSource.isSavings && transferDest.isSavings;
    syncedSaving = isDeposit ? "DEPOSIT" : "WITHDRAW";

    await savingsRepo.createSaving(user.id, {
      transactionId: created.id,
      monthYear: txMonthYear,
      title: isDeposit
        ? `โอนเข้าเงินเก็บ (${transferDest.name})`
        : `ถอนจากเงินเก็บ (${transferSource.name})`,
      amount: isDeposit
        ? toMoneyString(created.amount)
        : toMoneyString(toDecimal(created.amount).neg()),
      note:
        created.note?.trim() ||
        `โอนจาก ${transferSource.name} → ${transferDest.name}`,
      savedDate: created.transactionDate,
    });
  }

  if (created.type === "EXPENSE") {
    await checkAndSendBudgetAlert(user, created.categoryId);
  }
  return NextResponse.json(
    { transaction: created, syncedSaving },
    { status: 201 }
  );
}
