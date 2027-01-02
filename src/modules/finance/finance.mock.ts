import { randomUUID } from "node:crypto";
import { nowBangkok } from "@/lib/date";
import { getMockStore } from "@/lib/mock-store";
import { toMoneyString } from "@/lib/money";
import type { FinanceRepository } from "./finance.repository";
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

export class MockFinanceRepository implements FinanceRepository {
  async listCategories(userId: string): Promise<CategoryRecord[]> {
    const store = getMockStore();
    return store.categories.filter(
      (c) => c.isActive && (c.userId === null || c.userId === userId)
    );
  }

  async createCategory(
    userId: string,
    input: CreateCategoryInput
  ): Promise<CategoryRecord> {
    const store = getMockStore();
    const cat: CategoryRecord = {
      id: `cat-u-${randomUUID().slice(0, 8)}`,
      userId,
      name: input.name.trim(),
      type: input.type,
      icon: input.icon,
      color: input.color,
      isActive: true,
    };
    store.categories.push(cat);
    return cat;
  }

  async updateCategory(
    userId: string,
    id: string,
    input: UpdateCategoryInput
  ): Promise<CategoryRecord | null> {
    const store = getMockStore();
    const cat = store.categories.find(
      (c) => c.id === id && c.userId === userId && c.isActive
    );
    if (!cat) return null;
    if (input.name !== undefined) cat.name = input.name.trim();
    if (input.type !== undefined) cat.type = input.type;
    if (input.icon !== undefined) cat.icon = input.icon;
    if (input.color !== undefined) cat.color = input.color;
    return cat;
  }

  async deleteCategory(userId: string, id: string): Promise<boolean> {
    const store = getMockStore();
    const cat = store.categories.find(
      (c) => c.id === id && c.userId === userId && c.isActive
    );
    if (!cat) return false;
    cat.isActive = false;
    return true;
  }

  async listBankCatalog(includeInactive = false): Promise<BankCatalogRecord[]> {
    const store = getMockStore();
    return store.bankCatalog
      .filter((b) => includeInactive || b.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }

  async createBankCatalog(
    input: CreateBankCatalogInput
  ): Promise<BankCatalogRecord> {
    const store = getMockStore();
    const now = nowBangkok().toISOString();
    const item: BankCatalogRecord = {
      id: `bank-${randomUUID().slice(0, 8)}`,
      name: input.name.trim(),
      color: input.color ?? null,
      logoUrl: input.logoUrl ?? null,
      isActive: input.isActive ?? true,
      sortOrder: input.sortOrder ?? store.bankCatalog.length,
      createdAt: now,
      updatedAt: now,
    };
    store.bankCatalog.push(item);
    return item;
  }

  async updateBankCatalog(
    id: string,
    input: UpdateBankCatalogInput
  ): Promise<BankCatalogRecord | null> {
    const store = getMockStore();
    const item = store.bankCatalog.find((b) => b.id === id);
    if (!item) return null;
    if (input.name !== undefined) item.name = input.name.trim();
    if (input.color !== undefined) item.color = input.color;
    if (input.logoUrl !== undefined) item.logoUrl = input.logoUrl;
    if (input.isActive !== undefined) item.isActive = input.isActive;
    if (input.sortOrder !== undefined) item.sortOrder = input.sortOrder;
    item.updatedAt = nowBangkok().toISOString();
    return { ...item };
  }

  async deleteBankCatalog(id: string): Promise<boolean> {
    const store = getMockStore();
    const idx = store.bankCatalog.findIndex((b) => b.id === id);
    if (idx === -1) return false;
    store.bankCatalog.splice(idx, 1);
    for (const w of store.wallets) {
      if (w.bankId === id) w.bankId = null;
    }
    return true;
  }

  async toggleUserBankWallet(
    userId: string,
    bankId: string,
    active: boolean
  ): Promise<WalletRecord | null> {
    const store = getMockStore();
    const bank = store.bankCatalog.find((b) => b.id === bankId);
    if (!bank) return null;

    const existing = store.wallets.find(
      (w) => w.userId === userId && w.bankId === bankId
    );
    if (existing) {
      existing.isActive = active;
      return {
        ...existing,
        bankId: existing.bankId ?? null,
        color: bank.color ?? existing.color ?? null,
        logoUrl: bank.logoUrl ?? existing.logoUrl ?? null,
        isSavings: Boolean(existing.isSavings),
      };
    }

    if (!active) return null;

    const wallet: WalletRecord = {
      id: `wallet-${randomUUID().slice(0, 8)}`,
      userId,
      bankId: bank.id,
      name: bank.name,
      color: bank.color,
      logoUrl: bank.logoUrl,
      initialBalance: "0.00",
      isSavings: false,
      isActive: true,
    };
    store.wallets.push(wallet);
    return wallet;
  }

  async listWallets(userId: string): Promise<WalletRecord[]> {
    const store = getMockStore();
    const bankMap = new Map(store.bankCatalog.map((b) => [b.id, b]));
    return store.wallets
      .filter((w) => w.isActive && w.userId === userId)
      .map((w) => {
        const bank = w.bankId ? bankMap.get(w.bankId) : undefined;
        return {
          ...w,
          bankId: w.bankId ?? null,
          color: bank?.color ?? w.color ?? null,
          logoUrl: bank?.logoUrl ?? w.logoUrl ?? null,
          isSavings: Boolean(w.isSavings),
        };
      });
  }

  async createWallet(
    userId: string | null,
    input: CreateWalletInput
  ): Promise<WalletRecord> {
    const store = getMockStore();
    const wallet: WalletRecord = {
      id: `wallet-${randomUUID().slice(0, 8)}`,
      userId,
      bankId: input.bankId ?? null,
      name: input.name.trim(),
      color: input.color ?? null,
      logoUrl: input.logoUrl ?? null,
      initialBalance: toMoneyString(input.initialBalance ?? "0"),
      isSavings: Boolean(input.isSavings),
      isActive: true,
    };
    store.wallets.push(wallet);
    return wallet;
  }

  async updateWallet(
    userId: string,
    id: string,
    input: UpdateWalletInput,
    isAdmin = false
  ): Promise<WalletRecord | null> {
    const store = getMockStore();
    const w = store.wallets.find(
      (item) =>
        item.id === id &&
        item.isActive &&
        (item.userId === userId || (isAdmin && item.userId === null))
    );
    if (!w) return null;
    if (input.name !== undefined) w.name = input.name.trim();
    if (input.bankId !== undefined) w.bankId = input.bankId;
    if (input.color !== undefined) w.color = input.color;
    if (input.logoUrl !== undefined) w.logoUrl = input.logoUrl;
    if (input.initialBalance !== undefined) {
      w.initialBalance = toMoneyString(input.initialBalance);
    }
    if (input.isSavings !== undefined) {
      w.isSavings = Boolean(input.isSavings);
    }
    return {
      ...w,
      bankId: w.bankId ?? null,
      color: w.color ?? null,
      logoUrl: w.logoUrl ?? null,
      isSavings: Boolean(w.isSavings),
    };
  }

  async deleteWallet(
    userId: string,
    id: string,
    isAdmin = false
  ): Promise<boolean> {
    const store = getMockStore();
    const w = store.wallets.find(
      (item) =>
        item.id === id &&
        item.isActive &&
        (item.userId === userId || (isAdmin && item.userId === null))
    );
    if (!w) return false;
    w.isActive = false;
    return true;
  }

  async listTransactions(
    userId: string,
    filter?: TransactionFilter
  ): Promise<TransactionRecord[]> {
    const store = getMockStore();
    const q = filter?.q?.trim().toLowerCase();

    return store.transactions
      .filter((tx) => {
        if (tx.userId !== userId) return false;
        if (filter?.type && tx.type !== filter.type) return false;
        if (filter?.categoryId && tx.categoryId !== filter.categoryId)
          return false;
        if (filter?.startDate && tx.transactionDate < filter.startDate)
          return false;
        if (filter?.endDate && tx.transactionDate > filter.endDate)
          return false;
        if (q) {
          const cat = store.categories.find((c) => c.id === tx.categoryId);
          const matchNote = tx.note?.toLowerCase().includes(q) ?? false;
          const matchCat = cat?.name.toLowerCase().includes(q) ?? false;
          if (!matchNote && !matchCat) return false;
        }
        return true;
      })
      .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
      .map((tx) => ({ ...tx, toWalletId: tx.toWalletId ?? null }));
  }

  async getTransactionById(
    userId: string,
    id: string
  ): Promise<TransactionRecord | null> {
    const store = getMockStore();
    const tx = store.transactions.find(
      (item) => item.id === id && item.userId === userId
    );
    return tx ? { ...tx, toWalletId: tx.toWalletId ?? null } : null;
  }

  async createTransaction(
    userId: string,
    input: CreateTransactionInput
  ): Promise<TransactionRecord> {
    const store = getMockStore();
    const now = nowBangkok().toISOString();
    const tx: TransactionRecord = {
      id: `tx-${randomUUID().slice(0, 8)}`,
      userId,
      categoryId: input.categoryId,
      walletId: input.walletId ?? null,
      toWalletId: input.toWalletId ?? null,
      type: input.type,
      amount: toMoneyString(input.amount),
      note: input.note?.trim() || null,
      transactionDate: input.transactionDate,
      createdAt: now,
      updatedAt: now,
    };
    store.transactions.unshift(tx);
    return tx;
  }

  async updateTransaction(
    userId: string,
    id: string,
    input: UpdateTransactionInput
  ): Promise<TransactionRecord | null> {
    const store = getMockStore();
    const tx = store.transactions.find(
      (item) => item.id === id && item.userId === userId
    );
    if (!tx) return null;

    if (input.categoryId !== undefined) tx.categoryId = input.categoryId;
    if (input.walletId !== undefined) tx.walletId = input.walletId;
    if (input.toWalletId !== undefined) tx.toWalletId = input.toWalletId;
    if (input.type !== undefined) tx.type = input.type;
    if (input.amount !== undefined) tx.amount = toMoneyString(input.amount);
    if (input.note !== undefined) tx.note = input.note?.trim() || null;
    if (input.transactionDate !== undefined) {
      tx.transactionDate = input.transactionDate;
    }
    tx.updatedAt = nowBangkok().toISOString();
    return { ...tx, toWalletId: tx.toWalletId ?? null };
  }

  async deleteTransaction(userId: string, id: string): Promise<boolean> {
    const store = getMockStore();
    const idx = store.transactions.findIndex(
      (item) => item.id === id && item.userId === userId
    );
    if (idx === -1) return false;
    store.transactions.splice(idx, 1);
    return true;
  }

  async bulkUpdateTransactionDate(
    userId: string,
    ids: string[],
    transactionDate: string
  ): Promise<number> {
    const store = getMockStore();
    const idSet = new Set(ids);
    const now = nowBangkok().toISOString();
    let count = 0;
    for (const tx of store.transactions) {
      if (tx.userId === userId && idSet.has(tx.id)) {
        tx.transactionDate = transactionDate;
        tx.updatedAt = now;
        count += 1;
      }
    }
    return count;
  }

  async listBudgets(
    userId: string,
    monthYear: string
  ): Promise<MonthlyBudgetRecord[]> {
    const store = getMockStore();
    return store.monthlyBudgets.filter(
      (b) => b.userId === userId && b.monthYear === monthYear
    );
  }

  async upsertBudget(
    userId: string,
    input: UpsertBudgetInput
  ): Promise<MonthlyBudgetRecord> {
    const store = getMockStore();
    const existing = store.monthlyBudgets.find(
      (b) =>
        b.userId === userId &&
        b.categoryId === input.categoryId &&
        b.monthYear === input.monthYear
    );
    if (existing) {
      existing.limitAmount = toMoneyString(input.limitAmount);
      return existing;
    }
    const created: MonthlyBudgetRecord = {
      id: `budget-${randomUUID().slice(0, 8)}`,
      userId,
      categoryId: input.categoryId,
      monthYear: input.monthYear,
      limitAmount: toMoneyString(input.limitAmount),
      alerted80At: null,
      alerted100At: null,
    };
    store.monthlyBudgets.push(created);
    return created;
  }

  async markBudgetAlerted(
    userId: string,
    budgetId: string,
    level: 80 | 100
  ): Promise<void> {
    const store = getMockStore();
    const budget = store.monthlyBudgets.find(
      (b) => b.id === budgetId && b.userId === userId
    );
    if (!budget) return;
    const now = nowBangkok().toISOString();
    if (level === 80 && !budget.alerted80At) {
      budget.alerted80At = now;
    }
    if (level === 100 && !budget.alerted100At) {
      budget.alerted100At = now;
    }
  }

  async listSubscriptions(userId: string): Promise<SubscriptionRecord[]> {
    const store = getMockStore();
    return store.subscriptions
      .filter((s) => s.userId === userId)
      .sort((a, b) => a.dueDay - b.dueDay)
      .map((s) => ({ ...s, lastPaidMonth: s.lastPaidMonth ?? null }));
  }

  async createSubscription(
    userId: string,
    input: CreateSubscriptionInput
  ): Promise<SubscriptionRecord> {
    const store = getMockStore();
    const sub: SubscriptionRecord = {
      id: `sub-${randomUUID().slice(0, 8)}`,
      userId,
      name: input.name.trim(),
      amount: toMoneyString(input.amount),
      dueDay: Math.min(Math.max(1, input.dueDay), 31),
      categoryId: input.categoryId ?? null,
      isActive: true,
      lastNotifiedMonth: null,
      lastPaidMonth: null,
    };
    store.subscriptions.push(sub);
    return sub;
  }

  async updateSubscription(
    userId: string,
    id: string,
    input: UpdateSubscriptionInput
  ): Promise<SubscriptionRecord | null> {
    const store = getMockStore();
    const sub = store.subscriptions.find(
      (s) => s.id === id && s.userId === userId
    );
    if (!sub) return null;
    if (input.name !== undefined) sub.name = input.name.trim();
    if (input.amount !== undefined) sub.amount = toMoneyString(input.amount);
    if (input.dueDay !== undefined) {
      sub.dueDay = Math.min(Math.max(1, input.dueDay), 31);
    }
    if (input.categoryId !== undefined) sub.categoryId = input.categoryId;
    if (input.isActive !== undefined) sub.isActive = input.isActive;
    if (input.lastNotifiedMonth !== undefined) {
      sub.lastNotifiedMonth = input.lastNotifiedMonth;
    }
    if (input.lastPaidMonth !== undefined) {
      sub.lastPaidMonth = input.lastPaidMonth;
    }
    return { ...sub, lastPaidMonth: sub.lastPaidMonth ?? null };
  }

  async deleteSubscription(userId: string, id: string): Promise<boolean> {
    const store = getMockStore();
    const idx = store.subscriptions.findIndex(
      (s) => s.id === id && s.userId === userId
    );
    if (idx === -1) return false;
    store.subscriptions.splice(idx, 1);
    return true;
  }
}
