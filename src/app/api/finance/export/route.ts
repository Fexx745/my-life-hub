import { NextResponse } from "next/server";
import { getBillingCycleRange, getCurrentMonthYear } from "@/lib/date";
import { getSessionUser } from "@/modules/auth";
import {
  enrichTransactions,
  generateTransactionsCsv,
  getFinanceRepository,
} from "@/modules/finance";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const monthYear =
    searchParams.get("monthYear") || getCurrentMonthYear(user.billingCycleDay);
  const { start, end } = getBillingCycleRange(monthYear, user.billingCycleDay);

  const repo = await getFinanceRepository();
  const [categories, wallets, transactions] = await Promise.all([
    repo.listCategories(user.id),
    repo.listWallets(user.id),
    repo.listTransactions(user.id, {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    }),
  ]);

  const enriched = enrichTransactions(transactions, categories, wallets);
  const csv = generateTransactionsCsv(enriched);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="my-life-hub-${monthYear}.csv"`,
    },
  });
}
