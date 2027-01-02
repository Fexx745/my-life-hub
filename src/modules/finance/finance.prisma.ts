import { getPrismaClient } from "@/lib/prisma";
import { toMoneyString } from "@/lib/money";
import type { FinanceRepository } from "./finance.repository";
import type {
  CategoryRecord,
  CreateCategoryInput,
  CreateSubscriptionInput,
  CreateTransactionInput,
  CreateWalletInput,
  MonthlyBudgetRecord,
  SubscriptionRecord,
  TransactionFilter,
  TransactionRecord,
  UpdateCategoryInput,
  UpdateSubscriptionInput,
  UpdateTransactionInput,
  UpdateWalletInput,
  UpsertBudgetInput,
  WalletRecord,
} from "./finance.types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTransaction(t: any): TransactionRecord {
  return {
    id: t.id,
    userId: t.userId,
    categoryId: t.categoryId,
    walletId: t.walletId ?? null,
    toWalletId: t.toWalletId ?? null,
    type: t.type,
    amount: toMoneyString(String(t.amount)),
    note: t.note ?? null,
    transactionDate:
      t.transactionDate instanceof Date
        ? t.transactionDate.toISOString()
        : t.transactionDate,
    createdAt: t.createdAt instanceof Date ? t.createdAt.toISOString() : t.createdAt,
    updatedAt: t.updatedAt instanceof Date ? t.updatedAt.toISOString() : t.updatedAt,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapBudget(b: any): MonthlyBudgetRecord {
  return {
    id: b.id,
    userId: b.userId,
    categoryId: b.categoryId,
    monthYear: b.monthYear,
    limitAmount: toMoneyString(String(b.limitAmount)),
    alerted80At:
      b.alerted80At instanceof Date ? b.alerted80At.toISOString() : b.alerted80At ?? null,
    alerted100At:
      b.alerted100At instanceof Date
        ? b.alerted100At.toISOString()
        : b.alerted100At ?? null,
  };
}

export class PrismaFinanceRepository implements FinanceRepository {
  private async db() {
    return getPrismaClient();
  }

  async listCategories(userId: string): Promise<CategoryRecord[]> {
    const db = await this.db();
    return db.category.findMany({
      where: {
        isActive: true,
        OR: [{ userId: null }, { userId }],
      },
      orderBy: { name: "asc" },
    });
  }

  async createCategory(
    userId: string,
    input: CreateCategoryInput
  ): Promise<CategoryRecord> {
    const db = await this.db();
    return db.category.create({
      data: {
        userId,
        name: input.name.trim(),
        type: input.type,
        icon: input.icon,
        color: input.color,
        isActive: true,
      },
    });
  }

  async updateCategory(
    userId: string,
    id: string,
    input: UpdateCategoryInput
  ): Promise<CategoryRecord | null> {
    const db = await this.db();
    const existing = await db.category.findFirst({
      where: { id, userId, isActive: true },
    });
    if (!existing) return null;

    return db.category.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.icon !== undefined ? { icon: input.icon } : {}),
        ...(input.color !== undefined ? { color: input.color } : {}),
      },
    });
  }

  async deleteCategory(userId: string, id: string): Promise<boolean> {
    const db = await this.db();
    const res = await db.category.updateMany({
      where: { id, userId, isActive: true },
      data: { isActive: false },
    });
    return res.count > 0;
  }

  async listWallets(userId: string): Promise<WalletRecord[]> {
    const db = await this.db();
    const rows = await db.wallet.findMany({
      where: {
        isActive: true,
        userId,
      },
      orderBy: { name: "asc" },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return rows.map((w: any) => ({
      id: w.id,
      userId: w.userId ?? null,
      name: w.name,
      color: w.color ?? null,
      logoUrl: w.logoUrl ?? null,
      initialBalance: toMoneyString(String(w.initialBalance)),
      isSavings: Boolean(w.isSavings),
      isActive: w.isActive,
    }));
  }

  async createWallet(
    userId: string | null,
    input: CreateWalletInput
  ): Promise<WalletRecord> {
    const db = await this.db();
    const w = await db.wallet.create({
      data: {
        userId,
        name: input.name.trim(),
        color: input.color ?? null,
        logoUrl: input.logoUrl ?? null,
        initialBalance: toMoneyString(input.initialBalance ?? "0"),
        isSavings: Boolean(input.isSavings),
        isActive: true,
      },
    });
    return {
      id: w.id,
      userId: w.userId ?? null,
      name: w.name,
      color: w.color ?? null,
      logoUrl: w.logoUrl ?? null,
      initialBalance: toMoneyString(String(w.initialBalance)),
      isSavings: Boolean(w.isSavings),
      isActive: w.isActive,
    };
  }

  async updateWallet(
    userId: string,
    id: string,
    input: UpdateWalletInput,
    isAdmin = false
  ): Promise<WalletRecord | null> {
    const db = await this.db();
    const existing = await db.wallet.findFirst({
      where: {
        id,
        isActive: true,
        OR: isAdmin ? [{ userId }, { userId: null }] : [{ userId }],
      },
    });
    if (!existing) return null;
    const w = await db.wallet.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.color !== undefined ? { color: input.color } : {}),
        ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
        ...(input.initialBalance !== undefined
          ? { initialBalance: toMoneyString(input.initialBalance) }
          : {}),
        ...(input.isSavings !== undefined
          ? { isSavings: Boolean(input.isSavings) }
          : {}),
      },
    });
    return {
      id: w.id,
      userId: w.userId ?? null,
      name: w.name,
      color: w.color ?? null,
      logoUrl: w.logoUrl ?? null,
      initialBalance: toMoneyString(String(w.initialBalance)),
      isSavings: Boolean(w.isSavings),
      isActive: w.isActive,
    };
  }

  async deleteWallet(
    userId: string,
    id: string,
    isAdmin = false
  ): Promise<boolean> {
    const db = await this.db();
    const res = await db.wallet.updateMany({
      where: {
        id,
        isActive: true,
        OR: isAdmin ? [{ userId }, { userId: null }] : [{ userId }],
      },
      data: { isActive: false },
    });
    return res.count > 0;
  }

  async listTransactions(
    userId: string,
    filter?: TransactionFilter
  ): Promise<TransactionRecord[]> {
    const db = await this.db();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: Record<string, any> = { userId };

    if (filter?.type) where.type = filter.type;
    if (filter?.categoryId) where.categoryId = filter.categoryId;
    if (filter?.startDate || filter?.endDate) {
      where.transactionDate = {};
      if (filter.startDate) where.transactionDate.gte = new Date(filter.startDate);
      if (filter.endDate) where.transactionDate.lte = new Date(filter.endDate);
    }
    if (filter?.q?.trim()) {
      where.OR = [
        { note: { contains: filter.q.trim(), mode: "insensitive" } },
        { category: { name: { contains: filter.q.trim(), mode: "insensitive" } } },
      ];
    }

    const rows = await db.transaction.findMany({
      where,
      orderBy: { transactionDate: "desc" },
    });
    return rows.map(mapTransaction);
  }

  async getTransactionById(
    userId: string,
    id: string
  ): Promise<TransactionRecord | null> {
    const db = await this.db();
    const row = await db.transaction.findFirst({ where: { id, userId } });
    return row ? mapTransaction(row) : null;
  }

  async createTransaction(
    userId: string,
    input: CreateTransactionInput
  ): Promise<TransactionRecord> {
    const db = await this.db();
    const row = await db.transaction.create({
      data: {
        userId,
        categoryId: input.categoryId,
        walletId: input.walletId ?? null,
        toWalletId: input.toWalletId ?? null,
        type: input.type,
        amount: toMoneyString(input.amount),
        note: input.note?.trim() || null,
        transactionDate: new Date(input.transactionDate),
      },
    });
    return mapTransaction(row);
  }

  async updateTransaction(
    userId: string,
    id: string,
    input: UpdateTransactionInput
  ): Promise<TransactionRecord | null> {
    const db = await this.db();
    const existing = await db.transaction.findFirst({ where: { id, userId } });
    if (!existing) return null;

    const row = await db.transaction.update({
      where: { id },
      data: {
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.walletId !== undefined ? { walletId: input.walletId } : {}),
        ...(input.toWalletId !== undefined
          ? { toWalletId: input.toWalletId }
          : {}),
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.amount !== undefined ? { amount: toMoneyString(input.amount) } : {}),
        ...(input.note !== undefined ? { note: input.note?.trim() || null } : {}),
        ...(input.transactionDate !== undefined
          ? { transactionDate: new Date(input.transactionDate) }
          : {}),
      },
    });
    return mapTransaction(row);
  }

  async deleteTransaction(userId: string, id: string): Promise<boolean> {
    const db = await this.db();
    const result = await db.transaction.deleteMany({ where: { id, userId } });
    return result.count > 0;
  }

  async bulkUpdateTransactionDate(
    userId: string,
    ids: string[],
    transactionDate: string
  ): Promise<number> {
    if (ids.length === 0) return 0;
    const db = await this.db();
    const result = await db.transaction.updateMany({
      where: { id: { in: ids }, userId },
      data: { transactionDate: new Date(transactionDate) },
    });
    return result.count;
  }

  async listBudgets(
    userId: string,
    monthYear: string
  ): Promise<MonthlyBudgetRecord[]> {
    const db = await this.db();
    const rows = await db.monthlyBudget.findMany({
      where: { userId, monthYear },
    });
    return rows.map(mapBudget);
  }

  async upsertBudget(
    userId: string,
    input: UpsertBudgetInput
  ): Promise<MonthlyBudgetRecord> {
    const db = await this.db();
    const row = await db.monthlyBudget.upsert({
      where: {
        userId_categoryId_monthYear: {
          userId,
          categoryId: input.categoryId,
          monthYear: input.monthYear,
        },
      },
      update: {
        limitAmount: toMoneyString(input.limitAmount),
      },
      create: {
        userId,
        categoryId: input.categoryId,
        monthYear: input.monthYear,
        limitAmount: toMoneyString(input.limitAmount),
      },
    });
    return mapBudget(row);
  }

  async markBudgetAlerted(
    userId: string,
    budgetId: string,
    level: 80 | 100
  ): Promise<void> {
    const db = await this.db();
    await db.monthlyBudget.updateMany({
      where: { id: budgetId, userId },
      data: level === 80 ? { alerted80At: new Date() } : { alerted100At: new Date() },
    });
  }

  async listSubscriptions(userId: string): Promise<SubscriptionRecord[]> {
    const db = await this.db();
    const rows = await db.subscription.findMany({
      where: { userId },
      orderBy: { dueDay: "asc" },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return rows.map((s: any) => ({
      id: s.id,
      userId: s.userId,
      name: s.name,
      amount: toMoneyString(String(s.amount)),
      dueDay: s.dueDay,
      categoryId: s.categoryId ?? null,
      isActive: s.isActive,
      lastNotifiedMonth: s.lastNotifiedMonth ?? null,
      lastPaidMonth: s.lastPaidMonth ?? null,
    }));
  }

  async createSubscription(
    userId: string,
    input: CreateSubscriptionInput
  ): Promise<SubscriptionRecord> {
    const db = await this.db();
    const s = await db.subscription.create({
      data: {
        userId,
        name: input.name.trim(),
        amount: toMoneyString(input.amount),
        dueDay: Math.min(Math.max(1, input.dueDay), 31),
        categoryId: input.categoryId ?? null,
      },
    });
    return {
      id: s.id,
      userId: s.userId,
      name: s.name,
      amount: toMoneyString(String(s.amount)),
      dueDay: s.dueDay,
      categoryId: s.categoryId ?? null,
      isActive: s.isActive,
      lastNotifiedMonth: s.lastNotifiedMonth ?? null,
      lastPaidMonth: s.lastPaidMonth ?? null,
    };
  }

  async updateSubscription(
    userId: string,
    id: string,
    input: UpdateSubscriptionInput
  ): Promise<SubscriptionRecord | null> {
    const db = await this.db();
    const existing = await db.subscription.findFirst({ where: { id, userId } });
    if (!existing) return null;
    const s = await db.subscription.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.amount !== undefined ? { amount: toMoneyString(input.amount) } : {}),
        ...(input.dueDay !== undefined ? { dueDay: input.dueDay } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.lastNotifiedMonth !== undefined
          ? { lastNotifiedMonth: input.lastNotifiedMonth }
          : {}),
        ...(input.lastPaidMonth !== undefined
          ? { lastPaidMonth: input.lastPaidMonth }
          : {}),
      },
    });
    return {
      id: s.id,
      userId: s.userId,
      name: s.name,
      amount: toMoneyString(String(s.amount)),
      dueDay: s.dueDay,
      categoryId: s.categoryId ?? null,
      isActive: s.isActive,
      lastNotifiedMonth: s.lastNotifiedMonth ?? null,
      lastPaidMonth: s.lastPaidMonth ?? null,
    };
  }

  async deleteSubscription(userId: string, id: string): Promise<boolean> {
    const db = await this.db();
    const res = await db.subscription.deleteMany({ where: { id, userId } });
    return res.count > 0;
  }
}
