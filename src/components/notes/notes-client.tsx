"use client";

import * as React from "react";
import {
  Plus,
  Search,
  Pin,
  Archive,
  ArchiveRestore,
  Trash2,
  Pencil,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { formatThaiDate } from "@/lib/date";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { NoteRecord } from "@/modules/notes/notes.types";

const NOTE_COLORS: Record<string, string> = {
  amber: "border-amber-500/40 bg-amber-500/5",
  emerald: "border-emerald-500/40 bg-emerald-500/5",
  sky: "border-sky-500/40 bg-sky-500/5",
  violet: "border-violet-500/40 bg-violet-500/5",
  rose: "border-rose-500/40 bg-rose-500/5",
};

export function NotesClient() {
  const [notes, setNotes] = React.useState<NoteRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showArchived, setShowArchived] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedTag, setSelectedTag] = React.useState<string>("");

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingNote, setEditingNote] = React.useState<NoteRecord | null>(null);
  const [title, setTitle] = React.useState("");
  const [content, setContent] = React.useState("");
  const [tagsText, setTagsText] = React.useState("");
  const [color, setColor] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);

  const fetchNotes = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (showArchived) params.set("archived", "true");
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (selectedTag) params.set("tag", selectedTag);

      const res = await fetch(`/api/notes?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { notes: NoteRecord[] };
        setNotes(data.notes);
      }
    } finally {
      setLoading(false);
    }
  }, [showArchived, searchQuery, selectedTag]);

  React.useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const allTags = React.useMemo(() => {
    const set = new Set<string>();
    for (const n of notes) {
      for (const t of n.tags) set.add(t);
    }
    return Array.from(set);
  }, [notes]);

  function openCreateDialog() {
    setEditingNote(null);
    setTitle("");
    setContent("");
    setTagsText("");
    setColor("");
    setDialogOpen(true);
  }

  function openEditDialog(note: NoteRecord) {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setTagsText(note.tags.join(", "));
    setColor(note.color ?? "");
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("กรุณาระบุหัวข้อโน้ต");
      return;
    }

    setSaving(true);
    try {
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const url = editingNote ? `/api/notes/${editingNote.id}` : "/api/notes";
      const method = editingNote ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          tags,
          color: color || null,
        }),
      });

      if (!res.ok) {
        toast.error("บันทึกโน้ตไม่สำเร็จ");
        return;
      }

      toast.success(editingNote ? "แก้ไขโน้ตแล้ว" : "สร้างโน้ตใหม่แล้ว");
      setDialogOpen(false);
      fetchNotes();
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePin(note: NoteRecord) {
    const res = await fetch(`/api/notes/${note.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !note.isPinned }),
    });
    if (res.ok) {
      toast.success(note.isPinned ? "เลิกปักหมุดแล้ว" : "ปักหมุดโน้ตแล้ว");
      fetchNotes();
    }
  }

  async function handleToggleArchive(note: NoteRecord) {
    const res = await fetch(`/api/notes/${note.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: !note.isArchived }),
    });
    if (res.ok) {
      toast.success(
        note.isArchived ? "นำโน้ตกลับจากคลังแล้ว" : "เก็บโน้ตเข้าคลังแล้ว"
      );
      fetchNotes();
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/notes/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("ลบโน้ตเรียบร้อยแล้ว");
      fetchNotes();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">โน้ตส่วนตัว</h1>
          <p className="text-sm text-muted-foreground">
            จดบันทึกไอเดีย รายการของต้องซื้อ และข้อมูลสำคัญ
          </p>
        </div>
        <Button size="sm" className="gap-1.5 self-start sm:self-auto" onClick={openCreateDialog}>
          <Plus className="size-4" />
          สร้างโน้ตใหม่
        </Button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="ค้นหาหัวข้อ เนื้อหา หรือแท็ก..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex gap-1.5">
          <Button
            variant={!showArchived ? "default" : "outline"}
            size="sm"
            onClick={() => setShowArchived(false)}
          >
            โน้ตปัจจุบัน
          </Button>
          <Button
            variant={showArchived ? "default" : "outline"}
            size="sm"
            onClick={() => setShowArchived(true)}
          >
            คลังเก็บ (Archive)
          </Button>
        </div>
      </div>

      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Tag className="size-3.5 text-muted-foreground mr-1" />
          <Badge
            variant={selectedTag === "" ? "default" : "outline"}
            className="cursor-pointer"
            onClick={() => setSelectedTag("")}
          >
            ทั้งหมด
          </Badge>
          {allTags.map((t) => (
            <Badge
              key={t}
              variant={selectedTag === t ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => setSelectedTag((prev) => (prev === t ? "" : t))}
            >
              #{t}
            </Badge>
          ))}
        </div>
      )}

      {/* Notes Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      ) : notes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {showArchived
              ? "ยังไม่มีโน้ตในคลังเก็บ"
              : "ยังไม่มีโน้ต ลองกดปุ่ม \"สร้างโน้ตใหม่\" เพื่อเริ่มจดได้เลย"}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {notes.map((note) => (
            <Card
              key={note.id}
              className={cn(
                "flex flex-col justify-between transition-shadow hover:shadow-sm",
                note.color ? NOTE_COLORS[note.color] : ""
              )}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base leading-snug">
                    {note.title}
                  </CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "size-7 shrink-0",
                      note.isPinned ? "text-amber-500" : "text-muted-foreground"
                    )}
                    aria-label="ปักหมุด"
                    onClick={() => handleTogglePin(note)}
                  >
                    <Pin className="size-3.5" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 flex-1">
                <p className="text-sm text-muted-foreground whitespace-pre-line line-clamp-5">
                  {note.content}
                </p>
                {note.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {note.tags.map((t) => (
                      <Badge key={t} variant="secondary" className="text-[10px]">
                        #{t}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>

              <CardFooter className="pt-2 border-t border-border/50 flex items-center justify-between text-xs text-muted-foreground">
                <span>{formatThaiDate(note.updatedAt)}</span>
                <div className="flex items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label="แก้ไข"
                    onClick={() => openEditDialog(note)}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label={note.isArchived ? "นำออกจากคลัง" : "เก็บเข้าคลัง"}
                    onClick={() => handleToggleArchive(note)}
                  >
                    {note.isArchived ? (
                      <ArchiveRestore className="size-3.5" />
                    ) : (
                      <Archive className="size-3.5" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 text-destructive hover:text-destructive"
                    aria-label="ลบ"
                    onClick={() => handleDelete(note.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Note Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingNote ? "แก้ไขโน้ต" : "สร้างโน้ตใหม่"}
            </DialogTitle>
            <DialogDescription>
              จดบันทึกส่วนตัวของคุณ (คั่นแท็กด้วยเครื่องหมายจุลภาค ,)
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="note-title">หัวข้อ</Label>
              <Input
                id="note-title"
                placeholder="เช่น รายการของต้องซื้อเข้าบ้าน"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="note-content">เนื้อหา</Label>
              <Textarea
                id="note-content"
                rows={5}
                placeholder="พิมพ์รายละเอียด..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="note-tags">แท็ก (คั่นด้วย ,)</Label>
                <Input
                  id="note-tags"
                  placeholder="การเงิน, บ้าน"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="note-color">สีการ์ด</Label>
                <select
                  id="note-color"
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                >
                  <option value="">ปกติ</option>
                  <option value="amber">เหลือง</option>
                  <option value="emerald">เขียว</option>
                  <option value="sky">ฟ้า</option>
                  <option value="violet">ม่วง</option>
                  <option value="rose">ชมพู</option>
                </select>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              {editingNote ? "บันทึกการแก้ไข" : "บันทึกโน้ต"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
