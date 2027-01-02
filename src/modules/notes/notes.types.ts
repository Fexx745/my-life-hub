export type NoteType = "GENERAL" | "CREDENTIAL" | "REMINDER";

export interface NoteRecord {
  id: string;
  userId: string;
  noteType: NoteType;
  title: string;
  content: string;
  tags: string[];
  color: string | null;
  credentialHost: string | null;
  credentialUsername: string | null;
  credentialSecret: string | null;
  remindAt: string | null;
  remindedAt: string | null;
  isPinned: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NoteFilter {
  q?: string;
  tag?: string;
  noteType?: NoteType;
  archived?: boolean;
}

export interface CreateNoteInput {
  noteType?: NoteType;
  title: string;
  content: string;
  tags?: string[];
  color?: string | null;
  credentialHost?: string | null;
  credentialUsername?: string | null;
  credentialSecret?: string | null;
  remindAt?: string | null;
  isPinned?: boolean;
}

export interface UpdateNoteInput {
  noteType?: NoteType;
  title?: string;
  content?: string;
  tags?: string[];
  color?: string | null;
  credentialHost?: string | null;
  credentialUsername?: string | null;
  credentialSecret?: string | null;
  remindAt?: string | null;
  remindedAt?: string | null;
  isPinned?: boolean;
  isArchived?: boolean;
}
