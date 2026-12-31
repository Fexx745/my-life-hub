import type {
  CreateSavingInput,
  SavingEntryRecord,
  UpdateSavingInput,
} from "./savings.types";

export interface SavingsRepository {
  listSavings(userId: string, monthYear?: string): Promise<SavingEntryRecord[]>;
  createSaving(
    userId: string,
    input: CreateSavingInput
  ): Promise<SavingEntryRecord>;
  updateSaving(
    userId: string,
    id: string,
    input: UpdateSavingInput
  ): Promise<SavingEntryRecord | null>;
  deleteSaving(userId: string, id: string): Promise<boolean>;
}
