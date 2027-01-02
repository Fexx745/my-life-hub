import { NextResponse } from "next/server";
import { z } from "zod";
import { formatTHB, toDecimal, toMoneyString } from "@/lib/money";
import { getSessionUser } from "@/modules/auth";
import {
  getFinanceRepository,
  getWalletsWithBalances,
} from "@/modules/finance";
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
  transferBetweenWallets: z.boolean().optional(),
  fromWalletId: z.string().nullable().optional(),
  toWalletId: z.string().nullable().optional(),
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

  const {
    kind,
    transferBetweenWallets,
    fromWalletId,
    toWalletId,
    addAsIncome,
    walletId,
    ...rest
  } = parsed.data;

  const financeRepo = await getFinanceRepository();
  let linkedTransactionId: string | null = null;
  let computedNote = rest.note?.trim() || null;

  if (transferBetweenWallets) {
    if (!fromWalletId || !toWalletId) {
      return NextResponse.json(
        { error: "กรุณาเลือกทั้งบัญชีต้นทางและบัญชีปลายทาง" },
        { status: 400 }
      );
    }
    if (fromWalletId === toWalletId) {
      return NextResponse.json(
        { error: "บัญชีต้นทางและปลายทางต้องไม่ซ้ำกัน" },
        { status: 400 }
      );
    }

    const { wallets } = await getWalletsWithBalances(user.id);
    const source = wallets.find((w) => w.id === fromWalletId);
    const dest = wallets.find((w) => w.id === toWalletId);
    if (!source || !dest) {
      return NextResponse.json(
        { error: "ไม่พบบัญชีต้นทางหรือปลายทางในระบบของคุณ" },
        { status: 400 }
      );
    }

    const amountDec = toDecimal(rest.amount);
    const sourceBalDec = toDecimal(source.currentBalance);
    if (amountDec.greaterThan(sourceBalDec)) {
      return NextResponse.json(
        {
          error: `ยอดเงินใน "${source.name}" ไม่เพียงพอ (คงเหลือ ${formatTHB(sourceBalDec)})`,
        },
        { status: 400 }
      );
    }

    const categories = await financeRepo.listCategories(user.id);
    const fallbackCat =
      categories.find((c) => c.name.includes("อื่นๆ")) ?? categories[0];

    if (!fallbackCat) {
      return NextResponse.json(
        { error: "ไม่พบหมวดหมู่ในระบบ กรุณาสร้างหมวดหมู่ก่อน" },
        { status: 400 }
      );
    }

    const createdTx = await financeRepo.createTransaction(user.id, {
      categoryId: fallbackCat.id,
      walletId: source.id,
      toWalletId: dest.id,
      type: "TRANSFER",
      amount: toMoneyString(rest.amount),
      note: computedNote
        ? `${rest.title} (${computedNote})`
        : `${rest.title}: ${source.name} → ${dest.name}`,
      transactionDate: rest.savedDate,
    });

    linkedTransactionId = createdTx.id;
    if (!computedNote) {
      computedNote = `โอนจาก ${source.name} → ${dest.name}`;
    }
  }

  const signedAmount =
    kind === "WITHDRAW"
      ? toMoneyString(toDecimal(rest.amount).neg())
      : toMoneyString(rest.amount);

  const repo = await getSavingsRepository();
  const entry = await repo.createSaving(user.id, {
    ...rest,
    note: computedNote,
    amount: signedAmount,
    transactionId: linkedTransactionId,
  });

  // Legacy option: when NOT transferring between wallets, allow recording withdrawal as INCOME
  if (!transferBetweenWallets && kind === "WITHDRAW" && addAsIncome) {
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
