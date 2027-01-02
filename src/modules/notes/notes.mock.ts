import { randomUUID } from "node:crypto";
import { nowBangkok } from "@/lib/date";
import { getMockStore, type MockNote } from "@/lib/mock-store";
import type { NotesRepository } from "./notes.repository";
import type {
  CreateNoteInput,
  NoteFilter,
  NoteRecord,
  NoteType,
  UpdateNoteInput,
} from "./notes.types";

function mapMockNote(n: MockNote): NoteRecord {
  return {
    id: n.id,
    userId: n.userId,
    noteType: (n.noteType ?? "GENERAL") as NoteType,
    title: n.title,
    content: n.content,
    tags: n.tags,
    color: n.color ?? null,
    credentialHost: n.credentialHost ?? null,
    credentialUsername: n.credentialUsername ?? null,
    credentialSecret: n.credentialSecret ?? null,
    remindAt: n.remindAt ?? null,
    remindedAt: n.remindedAt ?? null,
    isPinned: n.isPinned,
    isArchived: n.isArchived,
    createdAt: n.createdAt,
    updatedAt: n.updatedAt,
  };
}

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
        if (filter?.noteType && (n.noteType ?? "GENERAL") !== filter.noteType) {
          return false;
        }
        if (tag && !n.tags.some((t) => t.toLowerCase() === tag)) return false;
        if (q) {
          const matchTitle = n.title.toLowerCase().includes(q);
          const matchContent = n.content.toLowerCase().includes(q);
          const matchHost = n.credentialHost?.toLowerCase().includes(q) ?? false;
          const matchUser =
            n.credentialUsername?.toLowerCase().includes(q) ?? false;
          const matchTag = n.tags.some((t) => t.toLowerCase().includes(q));
          if (
            !matchTitle &&
            !matchContent &&
            !matchHost &&
            !matchUser &&
            !matchTag
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      })
      .map(mapMockNote);
  }

  async getNoteById(userId: string, id: string): Promise<NoteRecord | null> {
    const store = getMockStore();
    const n = store.notes.find((item) => item.id === id && item.userId === userId);
    return n ? mapMockNote(n) : null;
  }

  async listDueReminderNotes(nowIso: string): Promise<NoteRecord[]> {
    const store = getMockStore();
    return store.notes
      .filter(
        (n) =>
          !n.isArchived &&
          Boolean(n.remindAt) &&
          !n.remindedAt &&
          n.remindAt! <= nowIso
      )
      .map(mapMockNote);
  }

  async createNote(userId: string, input: CreateNoteInput): Promise<NoteRecord> {
    const store = getMockStore();
    const now = nowBangkok().toISOString();
    const note: MockNote = {
      id: `note-${randomUUID().slice(0, 8)}`,
      userId,
      noteType: input.noteType ?? "GENERAL",
      title: input.title.trim(),
      content: input.content.trim(),
      tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
      color: input.color ?? null,
      credentialHost: input.credentialHost?.trim() || null,
      credentialUsername: input.credentialUsername?.trim() || null,
      credentialSecret: input.credentialSecret?.trim() || null,
      remindAt: input.remindAt ?? null,
      remindedAt: null,
      isPinned: input.isPinned ?? false,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    store.notes.unshift(note);
    return mapMockNote(note);
  }

  async updateNote(
    userId: string,
    id: string,
    input: UpdateNoteInput
  ): Promise<NoteRecord | null> {
    const store = getMockStore();
    const note = store.notes.find((n) => n.id === id && n.userId === userId);
    if (!note) return null;

    if (input.noteType !== undefined) note.noteType = input.noteType;
    if (input.title !== undefined) note.title = input.title.trim();
    if (input.content !== undefined) note.content = input.content.trim();
    if (input.tags !== undefined) {
      note.tags = input.tags.map((t) => t.trim()).filter(Boolean);
    }
    if (input.color !== undefined) note.color = input.color;
    if (input.credentialHost !== undefined) {
      note.credentialHost = input.credentialHost?.trim() || null;
    }
    if (input.credentialUsername !== undefined) {
      note.credentialUsername = input.credentialUsername?.trim() || null;
    }
    if (input.credentialSecret !== undefined) {
      note.credentialSecret = input.credentialSecret?.trim() || null;
    }
    if (input.remindAt !== undefined) {
      const changed = note.remindAt !== input.remindAt;
      note.remindAt = input.remindAt;
      if (changed && input.remindedAt === undefined) {
        note.remindedAt = null;
      }
    }
    if (input.remindedAt !== undefined) note.remindedAt = input.remindedAt;
    if (input.isPinned !== undefined) note.isPinned = input.isPinned;
    if (input.isArchived !== undefined) note.isArchived = input.isArchived;
    note.updatedAt = nowBangkok().toISOString();
    return mapMockNote(note);
  }

  async deleteNote(userId: string, id: string): Promise<boolean> {
    const store = getMockStore();
    const idx = store.notes.findIndex((n) => n.id === id && n.userId === userId);
    if (idx === -1) return false;
    store.notes.splice(idx, 1);
    return true;
  }
}
