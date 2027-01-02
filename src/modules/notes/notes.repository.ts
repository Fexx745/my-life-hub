import type {
  CreateNoteInput,
  NoteFilter,
  NoteRecord,
  UpdateNoteInput,
} from "./notes.types";

export interface NotesRepository {
  listNotes(userId: string, filter?: NoteFilter): Promise<NoteRecord[]>;
  getNoteById(userId: string, id: string): Promise<NoteRecord | null>;
  listDueReminderNotes(nowIso: string): Promise<NoteRecord[]>;
  createNote(userId: string, input: CreateNoteInput): Promise<NoteRecord>;
  updateNote(
    userId: string,
    id: string,
    input: UpdateNoteInput
  ): Promise<NoteRecord | null>;
  deleteNote(userId: string, id: string): Promise<boolean>;
}
