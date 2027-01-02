import type {
  BankCatalogRecord,
  CategoryRecord,
  CreateBankCatalogInput,
  CreateCategoryInput,
  CreateSubscriptionInput,
  CreateTransactionInput,
  CreateWalletInput,
  MonthlyBudgetRecord,
  SubscriptionRecord,
  TransactionFilter,
  TransactionRecord,
  UpdateBankCatalogInput,
  UpdateCategoryInput,
  UpdateSubscriptionInput,
  UpdateTransactionInput,
  UpdateWalletInput,
  UpsertBudgetInput,
  WalletRecord,
} from "./finance.types";

export interface FinanceRepository {
  listCategories(userId: string): Promise<CategoryRecord[]>;
  createCategory(
    userId: string,
    input: CreateCategoryInput
  ): Promise<CategoryRecord>;
  updateCategory(
    userId: string,
    id: string,
    input: UpdateCategoryInput
  ): Promise<CategoryRecord | null>;
  deleteCategory(userId: string, id: string): Promise<boolean>;
  listBankCatalog(includeInactive?: boolean): Promise<BankCatalogRecord[]>;
  createBankCatalog(input: CreateBankCatalogInput): Promise<BankCatalogRecord>;
  updateBankCatalog(
    id: string,
    input: UpdateBankCatalogInput
  ): Promise<BankCatalogRecord | null>;
  deleteBankCatalog(id: string): Promise<boolean>;
  toggleUserBankWallet(
    userId: string,
    bankId: string,
    active: boolean
  ): Promise<WalletRecord | null>;
  listWallets(userId: string): Promise<WalletRecord[]>;
  createWallet(
    userId: string | null,
    input: CreateWalletInput
  ): Promise<WalletRecord>;
  updateWallet(
    userId: string,
    id: string,
    input: UpdateWalletInput,
    isAdmin?: boolean
  ): Promise<WalletRecord | null>;
  deleteWallet(userId: string, id: string, isAdmin?: boolean): Promise<boolean>;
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
  bulkUpdateTransactionDate(
    userId: string,
    ids: string[],
    transactionDate: string
  ): Promise<number>;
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
