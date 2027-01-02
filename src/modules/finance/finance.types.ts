import type { CategoryType, TransactionType } from "@/lib/mock-store";

export type { CategoryType, TransactionType };

export interface CategoryRecord {
  id: string;
  userId: string | null;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  isActive: boolean;
}

export interface BankCatalogRecord {
  id: string;
  name: string;
  color: string | null;
  logoUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBankCatalogInput {
  name: string;
  color?: string | null;
  logoUrl?: string | null;
  isActive?: boolean;
  sortOrder?: number;
}

export interface UpdateBankCatalogInput {
  name?: string;
  color?: string | null;
  logoUrl?: string | null;
  isActive?: boolean;
  sortOrder?: number;
}

export interface WalletRecord {
  id: string;
  userId: string | null;
  bankId: string | null;
  name: string;
  color: string | null;
  logoUrl: string | null;
  initialBalance: string;
  isSavings: boolean;
  isActive: boolean;
}

export interface WalletWithBalance extends WalletRecord {
  currentBalance: string;
}

export interface CreateWalletInput {
  name: string;
  bankId?: string | null;
  color?: string | null;
  logoUrl?: string | null;
  initialBalance?: string;
  isSavings?: boolean;
}

export interface UpdateWalletInput {
  name?: string;
  bankId?: string | null;
  color?: string | null;
  logoUrl?: string | null;
  initialBalance?: string;
  isSavings?: boolean;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  categoryId: string;
  walletId: string | null;
  toWalletId: string | null;
  type: TransactionType;
  amount: string;
  note: string | null;
  transactionDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionWithMeta extends TransactionRecord {
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  walletName: string | null;
  toWalletName: string | null;
}

export interface MonthlyBudgetRecord {
  id: string;
  userId: string;
  categoryId: string;
  monthYear: string;
  limitAmount: string;
  alerted80At: string | null;
  alerted100At: string | null;
}

export interface TransactionFilter {
  startDate?: string;
  endDate?: string;
  categoryId?: string;
  type?: TransactionType;
  q?: string;
}

export interface CreateTransactionInput {
  categoryId: string;
  walletId?: string | null;
  toWalletId?: string | null;
  type: TransactionType;
  amount: string;
  note?: string | null;
  transactionDate: string;
}

export interface UpdateTransactionInput {
  categoryId?: string;
  walletId?: string | null;
  toWalletId?: string | null;
  type?: TransactionType;
  amount?: string;
  note?: string | null;
  transactionDate?: string;
}

export interface UpsertBudgetInput {
  categoryId: string;
  monthYear: string;
  limitAmount: string;
}

export interface CreateCategoryInput {
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
}

export interface UpdateCategoryInput {
  name?: string;
  type?: CategoryType;
  icon?: string;
  color?: string;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  name: string;
  amount: string;
  dueDay: number;
  categoryId: string | null;
  isActive: boolean;
  lastNotifiedMonth: string | null;
  lastPaidMonth: string | null;
}

export interface CreateSubscriptionInput {
  name: string;
  amount: string;
  dueDay: number;
  categoryId?: string | null;
}

export interface UpdateSubscriptionInput {
  name?: string;
  amount?: string;
  dueDay?: number;
  categoryId?: string | null;
  isActive?: boolean;
  lastNotifiedMonth?: string | null;
  lastPaidMonth?: string | null;
}

export interface CategoryExpenseSlice {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  amount: number;
  amountStr: string;
  percent: number;
}

export interface DailyExpensePoint {
  date: string;
  label: string;
  expense: number;
}

export interface SixMonthComparisonPoint {
  monthYear: string;
  label: string;
  income: number;
  expense: number;
}

export interface BudgetProgressItem {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  monthYear: string;
  limitAmount: string;
  spentAmount: string;
  percent: number;
  status: "normal" | "warning80" | "exceeded100";
}

export interface DailyBudgetInsight {
  totalCycleDays: number;
  elapsedDays: number;
  remainingDays: number;
  cycleStatus: "past" | "current" | "future";
  monthSaved: string;
  unpaidSubscriptionsTotal: string;
  unpaidSubscriptionsCount: number;
  availableAfterSavings: string;
  dailyAllowance: string;
  dailyAllowanceAfterSavings: string;
  todaySpent: string;
  todayBudget: string;
  todayBudgetAfterSavings: string;
  todayRemaining: string;
  todayRemainingAfterSavings: string;
  actualDailySpend: string;
}

export interface DashboardSummary {
  monthYear: string;
  cycleStart: string;
  cycleEnd: string;
  totalIncome: string;
  totalExpense: string;
  netBalance: string;
  expenseChangePercent: number | null;
  incomeChangePercent: number | null;
  dailyBudgetInsight: DailyBudgetInsight;
  wallets: WalletWithBalance[];
  totalWalletBalance: string;
  categoryBreakdown: CategoryExpenseSlice[];
  dailyExpenses: DailyExpensePoint[];
  sixMonthComparison: SixMonthComparisonPoint[];
  topExpenses: TransactionWithMeta[];
  budgets: BudgetProgressItem[];
  cycleTransactions: TransactionWithMeta[];
}
