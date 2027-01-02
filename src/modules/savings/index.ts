import {
  formatThaiMonthYear,
  getBillingCycleRange,
  getCurrentMonthYear,
  getPreviousMonthYear,
} from "@/lib/date";
import { isMockMode } from "@/lib/env";
import { calcPercent, sumMoney, toMoneyString } from "@/lib/money";
import type { UserRecord } from "@/modules/auth/auth.types";
import { getFinanceRepository, getWalletsWithBalances } from "@/modules/finance";
import { MockSavingsRepository } from "./savings.mock";
import type { SavingsRepository } from "./savings.repository";
import type { SavingsSummary } from "./savings.types";

let mockInstance: SavingsRepository | null = null;
let prismaInstance: SavingsRepository | null = null;

export async function getSavingsRepository(): Promise<SavingsRepository> {
  if (isMockMode()) {
    if (!mockInstance) mockInstance = new MockSavingsRepository();
    return mockInstance;
  }

  if (!prismaInstance) {
    const { PrismaSavingsRepository } = await import("./savings.prisma");
    prismaInstance = new PrismaSavingsRepository();
  }
  return prismaInstance;
}

export async function getSavingsSummary(
  user: UserRecord,
  requestedMonthYear?: string
): Promise<SavingsSummary> {
  const monthYear =
    requestedMonthYear || getCurrentMonthYear(user.billingCycleDay);
  const { start, end } = getBillingCycleRange(monthYear, user.billingCycleDay);

  const [savingsRepo, financeRepo] = await Promise.all([
    getSavingsRepository(),
    getFinanceRepository(),
  ]);

  const [allSavings, cycleIncomeTxs, walletBalances] = await Promise.all([
    savingsRepo.listSavings(user.id),
    financeRepo.listTransactions(user.id, {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      type: "INCOME",
    }),
    getWalletsWithBalances(user.id),
  ]);

  const savingsWallets = walletBalances.wallets.filter((w) => w.isSavings);
  const totalSavingsWalletBalanceDec = sumMoney(
    savingsWallets.map((w) => w.currentBalance)
  );

  const entries = allSavings.filter((s) => s.monthYear === monthYear);
  const monthSavedDec = sumMoney(entries.map((e) => e.amount));
  const totalCumulativeDec = sumMoney(allSavings.map((e) => e.amount));
  const monthIncomeDec = sumMoney(cycleIncomeTxs.map((t) => t.amount));

  const sixMonths: string[] = [];
  let cursor = monthYear;
  for (let i = 0; i < 6; i++) {
    sixMonths.unshift(cursor);
    cursor = getPreviousMonthYear(cursor);
  }

  const sixMonthHistory = sixMonths.map((my) => {
    const sum = sumMoney(
      allSavings.filter((s) => s.monthYear === my).map((s) => s.amount)
    );
    return {
      monthYear: my,
      label: formatThaiMonthYear(my, true),
      amount: sum.toDecimalPlaces(2).toNumber(),
    };
  });

  return {
    monthYear,
    monthSaved: toMoneyString(monthSavedDec),
    totalCumulativeSaved: toMoneyString(totalCumulativeDec),
    monthIncome: toMoneyString(monthIncomeDec),
    savingRatePercent: calcPercent(monthSavedDec, monthIncomeDec),
    entries,
    sixMonthHistory,
    savingsWallets,
    totalSavingsWalletBalance: toMoneyString(totalSavingsWalletBalanceDec),
  };
}

export * from "./savings.types";
