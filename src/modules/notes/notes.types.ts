export interface NoteRecord {
  id: string;
  userId: string;
  title: string;
  content: string;
  tags: string[];
  color: string | null;
  isPinned: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NoteFilter {
  q?: string;
  tag?: string;
  archived?: boolean;
}

export interface CreateNoteInput {
  title: string;
  content: string;
  tags?: string[];
  color?: string | null;
  isPinned?: boolean;
}

export interface UpdateNoteInput {
  title?: string;
  content?: string;
  tags?: string[];
  color?: string | null;
  isPinned?: boolean;
  isArchived?: boolean;
}
