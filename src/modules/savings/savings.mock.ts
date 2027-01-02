import { randomUUID } from "node:crypto";
import { nowBangkok } from "@/lib/date";
import { getMockStore } from "@/lib/mock-store";
import { toMoneyString } from "@/lib/money";
import type { SavingsRepository } from "./savings.repository";
import type {
  CreateSavingInput,
  SavingEntryRecord,
  UpdateSavingInput,
} from "./savings.types";

export class MockSavingsRepository implements SavingsRepository {
  async listSavings(
    userId: string,
    monthYear?: string
  ): Promise<SavingEntryRecord[]> {
    const store = getMockStore();
    return store.savingEntries
      .filter((s) => {
        if (s.userId !== userId) return false;
        if (monthYear && s.monthYear !== monthYear) return false;
        return true;
      })
      .sort((a, b) => b.savedDate.localeCompare(a.savedDate));
  }

  async createSaving(
    userId: string,
    input: CreateSavingInput
  ): Promise<SavingEntryRecord> {
    const store = getMockStore();
    const now = nowBangkok().toISOString();
    const entry: SavingEntryRecord = {
      id: `sav-${randomUUID().slice(0, 8)}`,
      userId,
      transactionId: input.transactionId ?? null,
      monthYear: input.monthYear,
      title: input.title.trim(),
      amount: toMoneyString(input.amount),
      note: input.note?.trim() || null,
      savedDate: input.savedDate,
      createdAt: now,
      updatedAt: now,
    };
    store.savingEntries.unshift(entry);
    return entry;
  }

  async updateSaving(
    userId: string,
    id: string,
    input: UpdateSavingInput
  ): Promise<SavingEntryRecord | null> {
    const store = getMockStore();
    const entry = store.savingEntries.find(
      (s) => s.id === id && s.userId === userId
    );
    if (!entry) return null;

    if (input.monthYear !== undefined) entry.monthYear = input.monthYear;
    if (input.title !== undefined) entry.title = input.title.trim();
    if (input.amount !== undefined) entry.amount = toMoneyString(input.amount);
    if (input.note !== undefined) entry.note = input.note?.trim() || null;
    if (input.savedDate !== undefined) entry.savedDate = input.savedDate;
    entry.updatedAt = nowBangkok().toISOString();
    return entry;
  }

  async deleteSaving(userId: string, id: string): Promise<boolean> {
    const store = getMockStore();
    const idx = store.savingEntries.findIndex(
      (s) => s.id === id && s.userId === userId
    );
    if (idx === -1) return false;
    store.savingEntries.splice(idx, 1);
    return true;
  }
}
