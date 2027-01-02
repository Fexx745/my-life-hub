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
  KeyRound,
  BellRing,
  StickyNote,
  Copy,
  Check,
  Eye,
  EyeOff,
  Clock,
  CheckCircle2,
  Send,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { formatThaiDate, toBangkok } from "@/lib/date";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { NoteRecord, NoteType } from "@/modules/notes/notes.types";

const NOTE_COLORS: Record<string, string> = {
  amber: "border-amber-500/40 bg-amber-500/5",
  emerald: "border-emerald-500/40 bg-emerald-500/5",
  sky: "border-sky-500/40 bg-sky-500/5",
  violet: "border-violet-500/40 bg-violet-500/5",
  rose: "border-rose-500/40 bg-rose-500/5",
};

const CREDENTIAL_PRESETS = [
  { label: "SSH / Server", tag: "SSH", hostPlaceholder: "ssh root@103.x.x.x" },
  { label: "Facebook", tag: "Facebook", hostPlaceholder: "https://facebook.com" },
  { label: "LINE", tag: "LINE", hostPlaceholder: "LINE Account / OA" },
  { label: "Google / Email", tag: "Email", hostPlaceholder: "https://mail.google.com" },
  { label: "Wi-Fi", tag: "Wi-Fi", hostPlaceholder: "ชื่อ Wi-Fi (SSID)" },
];

function getTodayBangkokDate(): string {
  const now = new Date();
  const bkk = new Date(
    now.toLocaleString("en-US", { timeZone: "Asia/Bangkok" })
  );
  const y = bkk.getFullYear();
  const m = String(bkk.getMonth() + 1).padStart(2, "0");
  const d = String(bkk.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function NotesClient() {
  const [notes, setNotes] = React.useState<NoteRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showArchived, setShowArchived] = React.useState(false);
  const [typeFilter, setTypeFilter] = React.useState<NoteType | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedTag, setSelectedTag] = React.useState<string>("");

  // Per-note secret visibility & copy feedback
  const [revealedIds, setRevealedIds] = React.useState<Record<string, boolean>>(
    {}
  );
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [sendingRemindId, setSendingRemindId] = React.useState<string | null>(
    null
  );

  // Create / Edit Dialog
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingNote, setEditingNote] = React.useState<NoteRecord | null>(null);
  const [noteType, setNoteType] = React.useState<NoteType>("GENERAL");
  const [title, setTitle] = React.useState("");
  const [content, setContent] = React.useState("");
  const [tagsText, setTagsText] = React.useState("");
  const [color, setColor] = React.useState<string>("");
  const [credentialHost, setCredentialHost] = React.useState("");
  const [credentialUsername, setCredentialUsername] = React.useState("");
  const [credentialSecret, setCredentialSecret] = React.useState("");
  const [showFormSecret, setShowFormSecret] = React.useState(false);
  const [enableReminder, setEnableReminder] = React.useState(false);
  const [remindDate, setRemindDate] = React.useState(getTodayBangkokDate);
  const [remindTime, setRemindTime] = React.useState("09:00");
  const [saving, setSaving] = React.useState(false);

  const fetchNotes = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (showArchived) params.set("archived", "true");
      if (typeFilter !== "ALL") params.set("noteType", typeFilter);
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
  }, [showArchived, typeFilter, searchQuery, selectedTag]);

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

  async function handleCopy(text: string, label: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`คัดลอก ${label} แล้ว`);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1500);
    } catch {
      toast.error("คัดลอกไม่สำเร็จ");
    }
  }

  function openCreateDialog(initialType: NoteType = "GENERAL") {
    setEditingNote(null);
    setNoteType(initialType);
    setTitle("");
    setContent("");
    setTagsText("");
    setColor(
      initialType === "CREDENTIAL"
        ? "emerald"
        : initialType === "REMINDER"
          ? "violet"
          : ""
    );
    setCredentialHost("");
    setCredentialUsername("");
    setCredentialSecret("");
    setShowFormSecret(false);
    setEnableReminder(initialType === "REMINDER");
    setRemindDate(getTodayBangkokDate());
    setRemindTime("09:00");
    setDialogOpen(true);
  }

  function openEditDialog(note: NoteRecord) {
    setEditingNote(note);
    setNoteType(note.noteType ?? "GENERAL");
    setTitle(note.title);
    setContent(note.content);
    setTagsText(note.tags.join(", "));
    setColor(note.color ?? "");
    setCredentialHost(note.credentialHost ?? "");
    setCredentialUsername(note.credentialUsername ?? "");
    setCredentialSecret(note.credentialSecret ?? "");
    setShowFormSecret(false);
    if (note.remindAt) {
      const bkk = toBangkok(note.remindAt);
      setEnableReminder(true);
      setRemindDate(bkk.format("YYYY-MM-DD"));
      setRemindTime(bkk.format("HH:mm"));
    } else {
      setEnableReminder(false);
      setRemindDate(getTodayBangkokDate());
      setRemindTime("09:00");
    }
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("กรุณาระบุหัวข้อโน้ต");
      return;
    }

    let remindAtIso: string | null = null;
    if (enableReminder || noteType === "REMINDER") {
      if (!remindDate) {
        toast.error("กรุณาระบุวันที่แจ้งเตือน");
        return;
      }
      const timePart = remindTime || "09:00";
      remindAtIso = new Date(`${remindDate}T${timePart}:00+07:00`).toISOString();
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
          noteType,
          title: title.trim(),
          content: content.trim(),
          tags,
          color: color || null,
          credentialHost:
            noteType === "CREDENTIAL" ? credentialHost.trim() || null : null,
          credentialUsername:
            noteType === "CREDENTIAL"
              ? credentialUsername.trim() || null
              : null,
          credentialSecret:
            noteType === "CREDENTIAL" ? credentialSecret.trim() || null : null,
          remindAt: remindAtIso,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "บันทึกโน้ตไม่สำเร็จ");
        return;
      }

      toast.success(editingNote ? "แก้ไขโน้ตแล้ว" : "สร้างโน้ตใหม่แล้ว");
      setDialogOpen(false);
      fetchNotes();
    } finally {
      setSaving(false);
    }
  }

  async function handleSendRemindNow(note: NoteRecord) {
    setSendingRemindId(note.id);
    try {
      const res = await fetch(`/api/notes/${note.id}/remind`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "ส่งแจ้งเตือน LINE ไม่สำเร็จ");
        return;
      }
      toast.success(`ส่งแจ้งเตือน "${note.title}" เข้า LINE เรียบร้อยแล้ว`);
      fetchNotes();
    } finally {
      setSendingRemindId(null);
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
            จดบันทึก, เก็บรหัสผ่าน/SSH พร้อมคัดลอก 1 คลิก และตั้งแจ้งเตือนความจำเข้า LINE
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 self-start sm:self-auto">
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => openCreateDialog("CREDENTIAL")}
          >
            <KeyRound className="size-3.5 text-emerald-500" />
            เก็บรหัส
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => openCreateDialog("REMINDER")}
          >
            <BellRing className="size-3.5 text-violet-500" />
            เตือนความจำ
          </Button>
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => openCreateDialog("GENERAL")}
          >
            <Plus className="size-4" />
            สร้างโน้ตใหม่
          </Button>
        </div>
      </div>

      {/* Type Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { key: "ALL", label: "ทั้งหมด", icon: StickyNote },
            { key: "GENERAL", label: "โน้ตทั่วไป", icon: StickyNote },
            { key: "CREDENTIAL", label: "รหัสผ่าน / SSH", icon: KeyRound },
            { key: "REMINDER", label: "เตือนความจำ", icon: BellRing },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = typeFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTypeFilter(tab.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors shrink-0",
                active
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              <Icon className="size-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="ค้นหาหัวข้อ, เนื้อหา, Host, Username หรือแท็ก..."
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
              : "ยังไม่มีโน้ต กดปุ่ม \"สร้างโน้ตใหม่\", \"เก็บรหัส\" หรือ \"เตือนความจำ\" ด้านบนได้เลย"}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {notes.map((note) => {
            const isCredential = note.noteType === "CREDENTIAL";
            const isRevealed = Boolean(revealedIds[note.id]);
            const remindBkk = note.remindAt ? toBangkok(note.remindAt) : null;
            const isOverdue =
              Boolean(note.remindAt) &&
              !note.remindedAt &&
              new Date(note.remindAt!).getTime() <= Date.now();

            return (
              <Card
                key={note.id}
                className={cn(
                  "flex flex-col justify-between transition-shadow hover:shadow-sm",
                  note.color && NOTE_COLORS[note.color]
                )}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isCredential && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          >
                            <KeyRound className="size-2.5" />
                            รหัสผ่าน
                          </Badge>
                        )}
                        {note.noteType === "REMINDER" && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] gap-1 bg-violet-500/15 text-violet-700 dark:text-violet-300"
                          >
                            <BellRing className="size-2.5" />
                            เตือนความจำ
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-base leading-snug break-words">
                        {note.title}
                      </CardTitle>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className={cn(
                        "size-7 shrink-0",
                        note.isPinned && "text-primary"
                      )}
                      aria-label="ปักหมุด"
                      onClick={() => handleTogglePin(note)}
                    >
                      <Pin
                        className={cn(
                          "size-3.5",
                          note.isPinned && "fill-current"
                        )}
                      />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-2.5 flex-1">
                  {/* Credential Vault Rows */}
                  {isCredential &&
                    (note.credentialHost ||
                      note.credentialUsername ||
                      note.credentialSecret) && (
                      <div className="rounded-lg border border-border/70 bg-background/70 p-2.5 space-y-1.5 text-xs">
                        {note.credentialHost && (
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="min-w-0">
                              <span className="text-[10px] text-muted-foreground block">
                                Host / SSH / URL
                              </span>
                              <span className="font-mono text-xs break-all">
                                {note.credentialHost}
                              </span>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-7 shrink-0"
                              aria-label="คัดลอก Host"
                              onClick={() =>
                                handleCopy(
                                  note.credentialHost!,
                                  "Host/SSH",
                                  `${note.id}:host`
                                )
                              }
                            >
                              {copiedKey === `${note.id}:host` ? (
                                <Check className="size-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                            </Button>
                          </div>
                        )}

                        {note.credentialUsername && (
                          <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-border/50 first:border-t-0 first:pt-0">
                            <div className="min-w-0">
                              <span className="text-[10px] text-muted-foreground block">
                                Username / Email
                              </span>
                              <span className="font-mono text-xs break-all">
                                {note.credentialUsername}
                              </span>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-7 shrink-0"
                              aria-label="คัดลอก Username"
                              onClick={() =>
                                handleCopy(
                                  note.credentialUsername!,
                                  "Username",
                                  `${note.id}:user`
                                )
                              }
                            >
                              {copiedKey === `${note.id}:user` ? (
                                <Check className="size-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                            </Button>
                          </div>
                        )}

                        {note.credentialSecret && (
                          <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-border/50 first:border-t-0 first:pt-0">
                            <div className="min-w-0">
                              <span className="text-[10px] text-muted-foreground block">
                                Password / Token
                              </span>
                              <span className="font-mono text-xs break-all">
                                {isRevealed
                                  ? note.credentialSecret
                                  : "••••••••••••"}
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-7"
                                aria-label={isRevealed ? "ซ่อนรหัส" : "ดูรหัส"}
                                onClick={() =>
                                  setRevealedIds((prev) => ({
                                    ...prev,
                                    [note.id]: !prev[note.id],
                                  }))
                                }
                              >
                                {isRevealed ? (
                                  <EyeOff className="size-3.5" />
                                ) : (
                                  <Eye className="size-3.5" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-7"
                                aria-label="คัดลอกรหัสผ่าน"
                                onClick={() =>
                                  handleCopy(
                                    note.credentialSecret!,
                                    "รหัสผ่าน",
                                    `${note.id}:secret`
                                  )
                                }
                              >
                                {copiedKey === `${note.id}:secret` ? (
                                  <Check className="size-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="size-3.5" />
                                )}
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                  {/* Reminder Badge */}
                  {remindBkk && (
                    <div
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px]",
                        note.remindedAt
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : isOverdue
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            : "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300"
                      )}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                        {note.remindedAt ? (
                          <CheckCircle2 className="size-3.5 shrink-0" />
                        ) : (
                          <Clock className="size-3.5 shrink-0" />
                        )}
                        <span className="truncate">
                          {formatThaiDate(note.remindAt!)} •{" "}
                          {remindBkk.format("HH:mm")} น.
                        </span>
                      </span>
                      <span className="shrink-0 font-medium">
                        {note.remindedAt ? "แจ้ง LINE แล้ว" : "รอแจ้งเตือน"}
                      </span>
                    </div>
                  )}

                  {note.content && (
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap line-clamp-5">
                      {note.content}
                    </p>
                  )}

                  {note.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {note.tags.map((t) => (
                        <Badge
                          key={t}
                          variant="secondary"
                          className="text-[10px]"
                        >
                          #{t}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>

                <CardFooter className="pt-2 border-t border-border/50 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-muted-foreground">
                    {formatThaiDate(note.updatedAt)}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {(note.remindAt || note.noteType === "REMINDER") && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-violet-600 dark:text-violet-400"
                        title="ส่งแจ้งเตือนเข้า LINE ทันที"
                        aria-label="ส่งแจ้งเตือนเข้า LINE ทันที"
                        disabled={sendingRemindId === note.id}
                        onClick={() => handleSendRemindNow(note)}
                      >
                        {sendingRemindId === note.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Send className="size-3.5" />
                        )}
                      </Button>
                    )}
                    {!isCredential && note.content && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label="คัดลอกเนื้อหา"
                        onClick={() =>
                          handleCopy(
                            note.content,
                            "เนื้อหาโน้ต",
                            `${note.id}:content`
                          )
                        }
                      >
                        {copiedKey === `${note.id}:content` ? (
                          <Check className="size-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                      </Button>
                    )}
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
                      aria-label={note.isArchived ? "นำกลับ" : "เก็บเข้าคลัง"}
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
            );
          })}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingNote ? "แก้ไขโน้ต" : "สร้างโน้ตใหม่"}
            </DialogTitle>
            <DialogDescription>
              เลือกประเภทโน้ต จดรหัสผ่านพร้อมเข้ารหัส หรือตั้งเวลาแจ้งเตือนเข้า LINE
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {/* Note Type Selector */}
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
              {(
                [
                  { key: "GENERAL", label: "ทั่วไป", icon: StickyNote },
                  { key: "CREDENTIAL", label: "รหัสผ่าน", icon: KeyRound },
                  { key: "REMINDER", label: "เตือนความจำ", icon: BellRing },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = noteType === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setNoteType(tab.key);
                      if (tab.key === "REMINDER") {
                        setEnableReminder(true);
                      }
                    }}
                    className={cn(
                      "flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors",
                      active
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="size-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Credential Quick Presets */}
            {noteType === "CREDENTIAL" && (
              <div className="space-y-1.5">
                <Label className="text-xs">เลือกด่วน</Label>
                <div className="flex flex-wrap gap-1.5">
                  {CREDENTIAL_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        if (!title.trim()) setTitle(p.label);
                        const existingTags = tagsText
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean);
                        if (!existingTags.includes(p.tag)) {
                          setTagsText([...existingTags, p.tag].join(", "));
                        }
                      }}
                      className="rounded-full border border-border px-2.5 py-1 text-xs hover:bg-muted transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="note-title">หัวข้อ</Label>
              <Input
                id="note-title"
                placeholder={
                  noteType === "CREDENTIAL"
                    ? "เช่น SSH Production Server, Facebook ส่วนตัว"
                    : noteType === "REMINDER"
                      ? "เช่น ต่อประกันรถยนต์, นัดหมอฟัน"
                      : "เช่น ไอเดียโปรเจกต์, ของที่ต้องซื้อ"
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {/* Credential Fields */}
            {noteType === "CREDENTIAL" && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.04] p-3 space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cred-host" className="text-xs">
                    Host / คำสั่ง SSH / URL (ไม่บังคับ)
                  </Label>
                  <Input
                    id="cred-host"
                    className="font-mono text-xs"
                    placeholder="เช่น ssh root@103.x.x.x หรือ https://facebook.com"
                    value={credentialHost}
                    onChange={(e) => setCredentialHost(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cred-user" className="text-xs">
                    Username / Email / เบอร์โทร
                  </Label>
                  <Input
                    id="cred-user"
                    className="font-mono text-xs"
                    placeholder="เช่น root หรือ user@email.com"
                    value={credentialUsername}
                    onChange={(e) => setCredentialUsername(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cred-secret" className="text-xs">
                    Password / Token / Passphrase (เข้ารหัสในฐานข้อมูล)
                  </Label>
                  <div className="relative">
                    <Input
                      id="cred-secret"
                      type={showFormSecret ? "text" : "password"}
                      className="font-mono text-xs pr-9"
                      placeholder="กรอกรหัสผ่านหรือ Token"
                      value={credentialSecret}
                      onChange={(e) => setCredentialSecret(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowFormSecret((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showFormSecret ? "ซ่อนรหัส" : "ดูรหัส"}
                    >
                      {showFormSecret ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Reminder Date/Time Section */}
            <div className="rounded-lg border border-border/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="note-enable-remind"
                    className="text-xs font-medium cursor-pointer flex items-center gap-1.5"
                  >
                    <BellRing className="size-3.5 text-violet-500" />
                    ตั้งวันเวลาแจ้งเตือนเข้า LINE
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    ระบบจะส่ง Flex Message แจ้งเตือนเข้าแชท LINE เมื่อถึงกำหนด
                  </p>
                </div>
                <Switch
                  id="note-enable-remind"
                  checked={enableReminder || noteType === "REMINDER"}
                  disabled={noteType === "REMINDER"}
                  onCheckedChange={setEnableReminder}
                />
              </div>

              {(enableReminder || noteType === "REMINDER") && (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div className="space-y-1">
                    <Label htmlFor="note-remind-date" className="text-xs">
                      วันที่แจ้งเตือน
                    </Label>
                    <Input
                      id="note-remind-date"
                      type="date"
                      value={remindDate}
                      onChange={(e) => setRemindDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="note-remind-time" className="text-xs">
                      เวลา (เวลาไทย)
                    </Label>
                    <Input
                      id="note-remind-time"
                      type="time"
                      value={remindTime}
                      onChange={(e) => setRemindTime(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note-content">
                {noteType === "CREDENTIAL" ? "หมายเหตุเพิ่มเติม (ไม่บังคับ)" : "เนื้อหา"}
              </Label>
              <Textarea
                id="note-content"
                rows={4}
                placeholder={
                  noteType === "CREDENTIAL"
                    ? "เช่น Port 2222, 2FA recovery code..."
                    : "รายละเอียดเพิ่มเติม..."
                }
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note-tags">แท็ก (คั่นด้วยจุลภาค ,)</Label>
              <Input
                id="note-tags"
                placeholder="เช่น SSH, งาน, ส่วนตัว"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>สีการ์ด (ไม่บังคับ)</Label>
              <div className="flex items-center gap-2">
                {["", "amber", "emerald", "sky", "violet", "rose"].map((c) => (
                  <button
                    key={c || "none"}
                    type="button"
                    onClick={() => setColor(c)}
                    className={cn(
                      "size-7 rounded-full border-2 transition-transform",
                      color === c
                        ? "border-primary scale-110"
                        : "border-transparent",
                      c === "" && "bg-muted border-border",
                      c === "amber" && "bg-amber-400",
                      c === "emerald" && "bg-emerald-400",
                      c === "sky" && "bg-sky-400",
                      c === "violet" && "bg-violet-400",
                      c === "rose" && "bg-rose-400"
                    )}
                    aria-label={c || "สีเริ่มต้น"}
                  />
                ))}
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={saving}>
              {editingNote ? "บันทึกการแก้ไข" : "สร้างโน้ต"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
