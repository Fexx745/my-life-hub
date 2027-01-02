import { getPrismaClient } from "@/lib/prisma";
import { toMoneyString } from "@/lib/money";
import type { SavingsRepository } from "./savings.repository";
import type {
  CreateSavingInput,
  SavingEntryRecord,
  UpdateSavingInput,
} from "./savings.types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapSaving(s: any): SavingEntryRecord {
  return {
    id: s.id,
    userId: s.userId,
    transactionId: s.transactionId ?? null,
    monthYear: s.monthYear,
    title: s.title,
    amount: toMoneyString(String(s.amount)),
    note: s.note ?? null,
    savedDate:
      s.savedDate instanceof Date ? s.savedDate.toISOString() : s.savedDate,
    createdAt:
      s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
    updatedAt:
      s.updatedAt instanceof Date ? s.updatedAt.toISOString() : s.updatedAt,
  };
}

export class PrismaSavingsRepository implements SavingsRepository {
  private async db() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (await getPrismaClient()) as any;
  }

  async listSavings(
    userId: string,
    monthYear?: string
  ): Promise<SavingEntryRecord[]> {
    const db = await this.db();
    const rows = await db.savingEntry.findMany({
      where: {
        userId,
        ...(monthYear ? { monthYear } : {}),
      },
      orderBy: { savedDate: "desc" },
    });
    return rows.map(mapSaving);
  }

  async createSaving(
    userId: string,
    input: CreateSavingInput
  ): Promise<SavingEntryRecord> {
    const db = await this.db();
    const row = await db.savingEntry.create({
      data: {
        userId,
        ...(input.transactionId ? { transactionId: input.transactionId } : {}),
        monthYear: input.monthYear,
        title: input.title.trim(),
        amount: toMoneyString(input.amount),
        note: input.note?.trim() || null,
        savedDate: new Date(input.savedDate),
      },
    });
    return mapSaving(row);
  }

  async updateSaving(
    userId: string,
    id: string,
    input: UpdateSavingInput
  ): Promise<SavingEntryRecord | null> {
    const db = await this.db();
    const existing = await db.savingEntry.findFirst({ where: { id, userId } });
    if (!existing) return null;

    const row = await db.savingEntry.update({
      where: { id },
      data: {
        ...(input.monthYear !== undefined ? { monthYear: input.monthYear } : {}),
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.amount !== undefined
          ? { amount: toMoneyString(input.amount) }
          : {}),
        ...(input.note !== undefined ? { note: input.note?.trim() || null } : {}),
        ...(input.savedDate !== undefined
          ? { savedDate: new Date(input.savedDate) }
          : {}),
      },
    });
    return mapSaving(row);
  }

  async deleteSaving(userId: string, id: string): Promise<boolean> {
    const db = await this.db();
    const res = await db.savingEntry.deleteMany({ where: { id, userId } });
    return res.count > 0;
  }
}
