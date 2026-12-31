import type {
  CategoryRecord,
  CreateSubscriptionInput,
  CreateTransactionInput,
  MonthlyBudgetRecord,
  SubscriptionRecord,
  TransactionFilter,
  TransactionRecord,
  UpdateSubscriptionInput,
  UpdateTransactionInput,
  UpsertBudgetInput,
  WalletRecord,
} from "./finance.types";

export interface FinanceRepository {
  listCategories(userId: string): Promise<CategoryRecord[]>;
  listWallets(userId: string): Promise<WalletRecord[]>;
  listTransactions(
    userId: string,
    filter?: TransactionFilter
  ): Promise<TransactionRecord[]>;
  getTransactionById(
    userId: string,
    id: string
  ): Promise<TransactionRecord | null>;
  createTransaction(
    userId: string,
    input: CreateTransactionInput
  ): Promise<TransactionRecord>;
  updateTransaction(
    userId: string,
    id: string,
    input: UpdateTransactionInput
  ): Promise<TransactionRecord | null>;
  deleteTransaction(userId: string, id: string): Promise<boolean>;
  listBudgets(
    userId: string,
    monthYear: string
  ): Promise<MonthlyBudgetRecord[]>;
  upsertBudget(
    userId: string,
    input: UpsertBudgetInput
  ): Promise<MonthlyBudgetRecord>;
  markBudgetAlerted(
    userId: string,
    budgetId: string,
    level: 80 | 100
  ): Promise<void>;
  listSubscriptions(userId: string): Promise<SubscriptionRecord[]>;
  createSubscription(
    userId: string,
    input: CreateSubscriptionInput
  ): Promise<SubscriptionRecord>;
  updateSubscription(
    userId: string,
    id: string,
    input: UpdateSubscriptionInput
  ): Promise<SubscriptionRecord | null>;
  deleteSubscription(userId: string, id: string): Promise<boolean>;
}
