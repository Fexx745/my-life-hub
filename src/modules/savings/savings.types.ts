import type { WalletWithBalance } from "@/modules/finance/finance.types";

export interface SavingEntryRecord {
  id: string;
  userId: string;
  transactionId?: string | null;
  monthYear: string;
  title: string;
  amount: string;
  note: string | null;
  savedDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSavingInput {
  transactionId?: string | null;
  monthYear: string;
  title: string;
  amount: string;
  note?: string | null;
  savedDate: string;
}

export interface UpdateSavingInput {
  monthYear?: string;
  title?: string;
  amount?: string;
  note?: string | null;
  savedDate?: string;
}

export interface MonthlySavingPoint {
  monthYear: string;
  label: string;
  amount: number;
}

export interface SavingsSummary {
  monthYear: string;
  monthSaved: string;
  totalCumulativeSaved: string;
  monthIncome: string;
  savingRatePercent: number;
  entries: SavingEntryRecord[];
  sixMonthHistory: MonthlySavingPoint[];
  savingsWallets: WalletWithBalance[];
  totalSavingsWalletBalance: string;
}
