import { randomUUID } from "node:crypto";
import { nowBangkok } from "@/lib/date";
import { getMockStore } from "@/lib/mock-store";
import type { NotesRepository } from "./notes.repository";
import type {
  CreateNoteInput,
  NoteFilter,
  NoteRecord,
  UpdateNoteInput,
} from "./notes.types";

export class MockNotesRepository implements NotesRepository {
  async listNotes(userId: string, filter?: NoteFilter): Promise<NoteRecord[]> {
    const store = getMockStore();
    const q = filter?.q?.trim().toLowerCase();
    const tag = filter?.tag?.trim().toLowerCase();
    const wantArchived = filter?.archived ?? false;

    return store.notes
      .filter((n) => {
        if (n.userId !== userId) return false;
        if (n.isArchived !== wantArchived) return false;
        if (tag && !n.tags.some((t) => t.toLowerCase() === tag)) return false;
        if (q) {
          const matchTitle = n.title.toLowerCase().includes(q);
          const matchContent = n.content.toLowerCase().includes(q);
          const matchTag = n.tags.some((t) => t.toLowerCase().includes(q));
          if (!matchTitle && !matchContent && !matchTag) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }

  async createNote(userId: string, input: CreateNoteInput): Promise<NoteRecord> {
    const store = getMockStore();
    const now = nowBangkok().toISOString();
    const note: NoteRecord = {
      id: `note-${randomUUID().slice(0, 8)}`,
      userId,
      title: input.title.trim(),
      content: input.content.trim(),
      tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
      color: input.color ?? null,
      isPinned: input.isPinned ?? false,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    store.notes.unshift(note);
    return note;
  }

  async updateNote(
    userId: string,
    id: string,
    input: UpdateNoteInput
  ): Promise<NoteRecord | null> {
    const store = getMockStore();
    const note = store.notes.find((n) => n.id === id && n.userId === userId);
    if (!note) return null;

    if (input.title !== undefined) note.title = input.title.trim();
    if (input.content !== undefined) note.content = input.content.trim();
    if (input.tags !== undefined) {
      note.tags = input.tags.map((t) => t.trim()).filter(Boolean);
    }
    if (input.color !== undefined) note.color = input.color;
    if (input.isPinned !== undefined) note.isPinned = input.isPinned;
    if (input.isArchived !== undefined) note.isArchived = input.isArchived;
    note.updatedAt = nowBangkok().toISOString();
    return note;
  }

  async deleteNote(userId: string, id: string): Promise<boolean> {
    const store = getMockStore();
    const idx = store.notes.findIndex((n) => n.id === id && n.userId === userId);
    if (idx === -1) return false;
    store.notes.splice(idx, 1);
    return true;
  }
}
