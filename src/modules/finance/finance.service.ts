import Decimal from "decimal.js";
import {
  formatThaiDate,
  formatThaiMonthYear,
  getBillingCycleRange,
  getCurrentMonthYear,
  getPreviousMonthYear,
  nowBangkok,
  toBangkok,
} from "@/lib/date";
import {
  calcChangePercent,
  calcPercent,
  subMoney,
  sumMoney,
  toDecimal,
  toMoneyString,
} from "@/lib/money";
import type { UserRecord } from "@/modules/auth/auth.types";
import { getSavingsRepository } from "@/modules/savings";
import { getFinanceRepository } from "./index";
import type {
  BudgetProgressItem,
  CategoryExpenseSlice,
  CategoryRecord,
  DailyBudgetInsight,
  DailyExpensePoint,
  DashboardSummary,
  SixMonthComparisonPoint,
  TransactionRecord,
  TransactionWithMeta,
  WalletRecord,
  WalletWithBalance,
} from "./finance.types";

export function enrichTransactions(
  transactions: TransactionRecord[],
  categories: CategoryRecord[],
  wallets: WalletRecord[]
): TransactionWithMeta[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const walletMap = new Map(wallets.map((w) => [w.id, w]));

  return transactions.map((tx) => {
    const cat = catMap.get(tx.categoryId);
    const wallet = tx.walletId ? walletMap.get(tx.walletId) : undefined;
    const toWallet = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
    return {
      ...tx,
      categoryName: cat?.name ?? "ไม่ระบุหมวดหมู่",
      categoryIcon: cat?.icon ?? "MoreHorizontal",
      categoryColor: cat?.color ?? "#64748b",
      walletName: wallet?.name ?? null,
      toWalletName: toWallet?.name ?? null,
    };
  });
}

export async function getWalletsWithBalances(userId: string): Promise<{
  wallets: WalletWithBalance[];
  totalBalance: string;
}> {
  const repo = await getFinanceRepository();
  const [wallets, allTxs] = await Promise.all([
    repo.listWallets(userId),
    repo.listTransactions(userId),
  ]);

  const balMap = new Map<string, Decimal>();
  for (const w of wallets) {
    balMap.set(w.id, toDecimal(w.initialBalance));
  }

  for (const tx of allTxs) {
    const amt = toDecimal(tx.amount);
    if (tx.type === "INCOME" && tx.walletId && balMap.has(tx.walletId)) {
      balMap.set(tx.walletId, balMap.get(tx.walletId)!.plus(amt));
    } else if (
      tx.type === "EXPENSE" &&
      tx.walletId &&
      balMap.has(tx.walletId)
    ) {
      balMap.set(tx.walletId, balMap.get(tx.walletId)!.minus(amt));
    } else if (tx.type === "TRANSFER") {
      if (tx.walletId && balMap.has(tx.walletId)) {
        balMap.set(tx.walletId, balMap.get(tx.walletId)!.minus(amt));
      }
      if (tx.toWalletId && balMap.has(tx.toWalletId)) {
        balMap.set(tx.toWalletId, balMap.get(tx.toWalletId)!.plus(amt));
      }
    }
  }

  let total = new Decimal(0);
  const result: WalletWithBalance[] = wallets.map((w) => {
    const cur = balMap.get(w.id) ?? new Decimal(0);
    total = total.plus(cur);
    return {
      ...w,
      currentBalance: toMoneyString(cur),
    };
  });

  return {
    wallets: result,
    totalBalance: toMoneyString(total),
  };
}

export async function getDashboardSummary(
  user: UserRecord,
  requestedMonthYear?: string
): Promise<DashboardSummary> {
  const repo = await getFinanceRepository();
  const monthYear =
    requestedMonthYear || getCurrentMonthYear(user.billingCycleDay);

  const { start: cycleStart, end: cycleEnd } = getBillingCycleRange(
    monthYear,
    user.billingCycleDay
  );
  const prevMonthYear = getPreviousMonthYear(monthYear);
  const { start: prevStart, end: prevEnd } = getBillingCycleRange(
    prevMonthYear,
    user.billingCycleDay
  );

  // Build 6-month list oldest -> newest ending at monthYear
  const sixMonths: string[] = [];
  let cursor = monthYear;
  for (let i = 0; i < 6; i++) {
    sixMonths.unshift(cursor);
    cursor = getPreviousMonthYear(cursor);
  }
  const oldestRange = getBillingCycleRange(sixMonths[0], user.billingCycleDay);

  const savingsRepo = await getSavingsRepository();
  const [
    categories,
    wallets,
    allSixMonthTxs,
    budgetsRaw,
    monthSavings,
    walletBalances,
    userSubscriptions,
  ] = await Promise.all([
    repo.listCategories(user.id),
    repo.listWallets(user.id),
    repo.listTransactions(user.id, {
      startDate: oldestRange.start.toISOString(),
      endDate: cycleEnd.toISOString(),
    }),
    repo.listBudgets(user.id, monthYear),
    savingsRepo.listSavings(user.id, monthYear).catch(() => []),
    getWalletsWithBalances(user.id),
    repo.listSubscriptions(user.id).catch(() => []),
  ]);

  const enrichedAll = enrichTransactions(allSixMonthTxs, categories, wallets);

  const cycleStartIso = cycleStart.toISOString();
  const cycleEndIso = cycleEnd.toISOString();
  const prevStartIso = prevStart.toISOString();
  const prevEndIso = prevEnd.toISOString();

  const cycleTransactions = enrichedAll.filter(
    (tx) => tx.transactionDate >= cycleStartIso && tx.transactionDate <= cycleEndIso
  );
  const prevTransactions = enrichedAll.filter(
    (tx) => tx.transactionDate >= prevStartIso && tx.transactionDate <= prevEndIso
  );

  const totalIncomeDec = sumMoney(
    cycleTransactions.filter((t) => t.type === "INCOME").map((t) => t.amount)
  );
  const totalExpenseDec = sumMoney(
    cycleTransactions.filter((t) => t.type === "EXPENSE").map((t) => t.amount)
  );
  const netBalanceDec = subMoney(totalIncomeDec, totalExpenseDec);

  const prevIncomeDec = sumMoney(
    prevTransactions.filter((t) => t.type === "INCOME").map((t) => t.amount)
  );
  const prevExpenseDec = sumMoney(
    prevTransactions.filter((t) => t.type === "EXPENSE").map((t) => t.amount)
  );

  // Category breakdown (EXPENSE only)
  const expenseByCat = new Map<string, Decimal>();
  for (const tx of cycleTransactions) {
    if (tx.type !== "EXPENSE") continue;
    const prev = expenseByCat.get(tx.categoryId) ?? new Decimal(0);
    expenseByCat.set(tx.categoryId, prev.plus(toDecimal(tx.amount)));
  }

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const categoryBreakdown: CategoryExpenseSlice[] = Array.from(
    expenseByCat.entries()
  )
    .map(([categoryId, amountDec]) => {
      const cat = catMap.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? "อื่นๆ",
        icon: cat?.icon ?? "MoreHorizontal",
        color: cat?.color ?? "#64748b",
        amount: amountDec.toDecimalPlaces(2).toNumber(),
        amountStr: toMoneyString(amountDec),
        percent: calcPercent(amountDec, totalExpenseDec),
      };
    })
    .sort((a, b) => b.amount - a.amount);

  // Daily expenses within cycle
  const dailyMap = new Map<string, Decimal>();
  let dayCursor = cycleStart.clone();
  while (dayCursor.isBefore(cycleEnd) || dayCursor.isSame(cycleEnd, "day")) {
    dailyMap.set(dayCursor.format("YYYY-MM-DD"), new Decimal(0));
    dayCursor = dayCursor.add(1, "day");
  }
  for (const tx of cycleTransactions) {
    if (tx.type !== "EXPENSE") continue;
    const key = toBangkok(tx.transactionDate).format("YYYY-MM-DD");
    const prev = dailyMap.get(key) ?? new Decimal(0);
    dailyMap.set(key, prev.plus(toDecimal(tx.amount)));
  }
  const dailyExpenses: DailyExpensePoint[] = Array.from(dailyMap.entries()).map(
    ([date, dec]) => ({
      date,
      label: date.slice(8, 10),
      expense: dec.toDecimalPlaces(2).toNumber(),
    })
  );

  // 6-Month comparison
  const sixMonthComparison: SixMonthComparisonPoint[] = sixMonths.map((my) => {
    const r = getBillingCycleRange(my, user.billingCycleDay);
    const sIso = r.start.toISOString();
    const eIso = r.end.toISOString();
    const inRange = enrichedAll.filter(
      (tx) => tx.transactionDate >= sIso && tx.transactionDate <= eIso
    );
    const inc = sumMoney(
      inRange.filter((t) => t.type === "INCOME").map((t) => t.amount)
    );
    const exp = sumMoney(
      inRange.filter((t) => t.type === "EXPENSE").map((t) => t.amount)
    );
    return {
      monthYear: my,
      label: formatThaiMonthYear(my, true),
      income: inc.toDecimalPlaces(2).toNumber(),
      expense: exp.toDecimalPlaces(2).toNumber(),
    };
  });

  // Top 5 expenses
  const topExpenses = [...cycleTransactions]
    .filter((tx) => tx.type === "EXPENSE")
    .sort((a, b) => toDecimal(b.amount).comparedTo(toDecimal(a.amount)))
    .slice(0, 5);

  // Budgets progress
  const budgets: BudgetProgressItem[] = budgetsRaw
    .map((b) => {
      const cat = catMap.get(b.categoryId);
      const spentDec = expenseByCat.get(b.categoryId) ?? new Decimal(0);
      const percent = calcPercent(spentDec, b.limitAmount);
      const status: BudgetProgressItem["status"] =
        percent >= 100
          ? "exceeded100"
          : percent >= 80
            ? "warning80"
            : "normal";

      return {
        id: b.id,
        categoryId: b.categoryId,
        categoryName: cat?.name ?? "ไม่ระบุหมวดหมู่",
        categoryIcon: cat?.icon ?? "MoreHorizontal",
        categoryColor: cat?.color ?? "#64748b",
        monthYear: b.monthYear,
        limitAmount: b.limitAmount,
        spentAmount: toMoneyString(spentDec),
        percent,
        status,
      };
    })
    .sort((a, b) => b.percent - a.percent);

  // Daily remaining budget insight (handles 28/29/30/31-day months & billingCycleDay accurately)
  const today = nowBangkok().startOf("day");
  const startDay = cycleStart.startOf("day");
  const endDay = cycleEnd.startOf("day");
  const totalCycleDays = Math.max(1, endDay.diff(startDay, "day") + 1);

  let cycleStatus: DailyBudgetInsight["cycleStatus"];
  let elapsedDays: number;
  let remainingDays: number;

  if (today.isAfter(endDay, "day")) {
    cycleStatus = "past";
    elapsedDays = totalCycleDays;
    remainingDays = 0;
  } else if (today.isBefore(startDay, "day")) {
    cycleStatus = "future";
    elapsedDays = 0;
    remainingDays = totalCycleDays;
  } else {
    cycleStatus = "current";
    elapsedDays = Math.max(1, today.diff(startDay, "day") + 1);
    remainingDays = Math.max(1, endDay.diff(today, "day") + 1);
  }

  const monthSavedDec = sumMoney(monthSavings.map((s) => s.amount));
  const unpaidSubs =
    cycleStatus === "past"
      ? []
      : userSubscriptions.filter(
          (s) => s.isActive && s.lastPaidMonth !== monthYear
        );
  const unpaidSubsDec = sumMoney(unpaidSubs.map((s) => s.amount));
  const availableAfterSavingsDec = subMoney(
    subMoney(netBalanceDec, monthSavedDec),
    unpaidSubsDec
  );

  const todayKey = today.format("YYYY-MM-DD");
  const todaySpentDec =
    cycleStatus === "current"
      ? sumMoney(
          cycleTransactions
            .filter(
              (tx) =>
                tx.type === "EXPENSE" &&
                toBangkok(tx.transactionDate).format("YYYY-MM-DD") === todayKey
            )
            .map((tx) => tx.amount)
        )
      : new Decimal(0);

  const safeDiv = (numerator: Decimal, days: number): Decimal => {
    if (days <= 0 || numerator.lessThanOrEqualTo(0)) return new Decimal(0);
    return numerator.div(days);
  };

  // Start-of-today balance = current balance + today's spend (keeps today's daily target steady all day)
  const startOfTodayBalanceDec = netBalanceDec.plus(todaySpentDec);
  const startOfTodayAfterSavingsDec = availableAfterSavingsDec.plus(todaySpentDec);

  const todayBudgetDec =
    cycleStatus === "current"
      ? safeDiv(startOfTodayBalanceDec, remainingDays)
      : safeDiv(netBalanceDec, remainingDays);
  const todayBudgetAfterSavingsDec =
    cycleStatus === "current"
      ? safeDiv(startOfTodayAfterSavingsDec, remainingDays)
      : safeDiv(availableAfterSavingsDec, remainingDays);

  const todayRemainingDec = subMoney(todayBudgetDec, todaySpentDec);
  const todayRemainingAfterSavingsDec = subMoney(
    todayBudgetAfterSavingsDec,
    todaySpentDec
  );

  const dailyBudgetInsight: DailyBudgetInsight = {
    totalCycleDays,
    elapsedDays,
    remainingDays,
    cycleStatus,
    monthSaved: toMoneyString(monthSavedDec),
    unpaidSubscriptionsTotal: toMoneyString(unpaidSubsDec),
    unpaidSubscriptionsCount: unpaidSubs.length,
    availableAfterSavings: toMoneyString(availableAfterSavingsDec),
    dailyAllowance: toMoneyString(safeDiv(netBalanceDec, remainingDays)),
    dailyAllowanceAfterSavings: toMoneyString(
      safeDiv(availableAfterSavingsDec, remainingDays)
    ),
    todaySpent: toMoneyString(todaySpentDec),
    todayBudget: toMoneyString(todayBudgetDec),
    todayBudgetAfterSavings: toMoneyString(todayBudgetAfterSavingsDec),
    todayRemaining: toMoneyString(todayRemainingDec),
    todayRemainingAfterSavings: toMoneyString(todayRemainingAfterSavingsDec),
    actualDailySpend:
      elapsedDays > 0
        ? toMoneyString(totalExpenseDec.div(elapsedDays))
        : "0.00",
  };

  return {
    monthYear,
    cycleStart: cycleStartIso,
    cycleEnd: cycleEndIso,
    totalIncome: toMoneyString(totalIncomeDec),
    totalExpense: toMoneyString(totalExpenseDec),
    netBalance: toMoneyString(netBalanceDec),
    expenseChangePercent: calcChangePercent(totalExpenseDec, prevExpenseDec),
    incomeChangePercent: calcChangePercent(totalIncomeDec, prevIncomeDec),
    dailyBudgetInsight,
    wallets: walletBalances.wallets,
    totalWalletBalance: walletBalances.totalBalance,
    categoryBreakdown,
    dailyExpenses,
    sixMonthComparison,
    topExpenses,
    budgets,
    cycleTransactions,
  };
}

export function generateTransactionsCsv(
  transactions: TransactionWithMeta[]
): string {
  const header = ["วันที่", "ประเภท", "หมวดหมู่", "กระเป๋าเงิน", "จำนวนเงิน (บาท)", "หมายเหตุ"];
  const escapeCsv = (val: string) => {
    const safe = val.replace(/"/g, '""');
    return /[",\n]/.test(safe) ? `"${safe}"` : safe;
  };

  const typeLabel: Record<string, string> = {
    INCOME: "รายรับ",
    EXPENSE: "รายจ่าย",
    TRANSFER: "โอนย้าย",
  };

  const rows = transactions.map((tx) =>
    [
      formatThaiDate(tx.transactionDate),
      typeLabel[tx.type] ?? tx.type,
      tx.categoryName,
      tx.walletName ?? "-",
      tx.amount,
      tx.note ?? "",
    ]
      .map(escapeCsv)
      .join(",")
  );

  // UTF-8 BOM for Thai compatibility in Excel
  return `\uFEFF${[header.join(","), ...rows].join("\r\n")}`;
}
