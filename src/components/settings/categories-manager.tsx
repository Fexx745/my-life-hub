"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Tags, X, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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
import {
  CATEGORY_ICON_LIST,
  CategoryIcon,
} from "@/components/finance/category-icon";
import type {
  CategoryRecord,
  CategoryType,
} from "@/modules/finance/finance.types";

const COLOR_OPTIONS = [
  "#f97316",
  "#ef4444",
  "#ec4899",
  "#a855f7",
  "#3b82f6",
  "#06b6d4",
  "#14b8a6",
  "#10b981",
  "#eab308",
  "#64748b",
];

export function CategoriesManager() {
  const [categories, setCategories] = React.useState<CategoryRecord[]>([]);
  const [hiddenCount, setHiddenCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CategoryRecord | null>(null);
  const [name, setName] = React.useState("");
  const [type, setType] = React.useState<CategoryType>("EXPENSE");
  const [icon, setIcon] = React.useState("Utensils");
  const [color, setColor] = React.useState("#f97316");
  const [saving, setSaving] = React.useState(false);

  const fetchCategories = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/finance/categories", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          categories: CategoryRecord[];
          hiddenCount?: number;
        };
        setCategories(data.categories);
        setHiddenCount(data.hiddenCount ?? 0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  function openCreate() {
    setEditing(null);
    setName("");
    setType("EXPENSE");
    setIcon("Utensils");
    setColor("#f97316");
    setDialogOpen(true);
  }

  function openEdit(cat: CategoryRecord) {
    setEditing(cat);
    setName(cat.name);
    setType(cat.type);
    setIcon(cat.icon);
    setColor(cat.color);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("กรุณาระบุชื่อหมวดหมู่");
      return;
    }

    setSaving(true);
    try {
      const url = editing
        ? `/api/finance/categories/${editing.id}`
        : "/api/finance/categories";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          type,
          icon,
          color,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "บันทึกหมวดหมู่ไม่สำเร็จ");
        return;
      }

      toast.success(
        editing ? "แก้ไขหมวดหมู่ส่วนตัวแล้ว" : "เพิ่มหมวดหมู่ส่วนตัวแล้ว"
      );
      setDialogOpen(false);
      fetchCategories();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/finance/categories/${id}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast.error(data.error ?? "ลบหมวดหมู่ไม่สำเร็จ");
      return;
    }
    toast.success("ลบหมวดหมู่เรียบร้อยแล้ว");
    fetchCategories();
  }

  async function handleRestoreSystem() {
    const res = await fetch("/api/finance/categories/restore-system", {
      method: "POST",
    });
    if (res.ok) {
      toast.success("กู้คืนหมวดหมู่เริ่มต้นระบบทั้งหมดแล้ว");
      fetchCategories();
    }
  }

  const personalCategories = categories.filter((c) => c.userId !== null);
  const systemCategories = categories.filter((c) => c.userId === null);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <Tags className="size-4" />
            จัดการหมวดหมู่ส่วนตัว
          </CardTitle>
          <CardDescription>
            เพิ่ม แก้ไข หรือลบหมวดหมู่รายรับ–รายจ่ายเฉพาะบัญชีของคุณ
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" className="gap-1" onClick={openCreate}>
          <Plus className="size-3.5" />
          เพิ่มหมวดหมู่
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {loading ? (
          <p className="text-xs text-muted-foreground">กำลังโหลดหมวดหมู่...</p>
        ) : (
          <>
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">
                หมวดหมู่ส่วนตัวของคุณ ({personalCategories.length})
              </div>
              {personalCategories.length === 0 ? (
                <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  ยังไม่มีหมวดหมู่ส่วนตัว กดปุ่ม &ldquo;เพิ่มหมวดหมู่&rdquo; เพื่อสร้างได้เลย
                </div>
              ) : (
                <div className="divide-y divide-border rounded-lg border">
                  {personalCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between p-2.5 gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="size-7 rounded-full flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: cat.color }}
                        >
                          <CategoryIcon name={cat.icon} className="size-3.5" />
                        </span>
                        <span className="text-sm font-medium truncate">
                          {cat.name}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {cat.type === "INCOME" ? "รายรับ" : "รายจ่าย"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          aria-label="แก้ไข"
                          onClick={() => openEdit(cat)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-destructive hover:text-destructive"
                          aria-label="ลบ"
                          onClick={() => handleDelete(cat.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-medium text-muted-foreground">
                  หมวดหมู่เริ่มต้นของระบบ ({systemCategories.length}) — กด X เพื่อซ่อนเฉพาะบัญชีคุณ
                </div>
                {hiddenCount > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs gap-1"
                    onClick={handleRestoreSystem}
                  >
                    <RotateCcw className="size-3" />
                    กู้คืน ({hiddenCount})
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {systemCategories.map((cat) => (
                  <Badge
                    key={cat.id}
                    variant="secondary"
                    className="gap-1.5 py-1 pl-2 pr-1 text-xs font-normal"
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    {cat.name}
                    <button
                      type="button"
                      aria-label={`ลบหมวดหมู่ ${cat.name}`}
                      onClick={() => handleDelete(cat.id)}
                      className="ml-0.5 rounded-full p-0.5 hover:bg-destructive/15 hover:text-destructive transition-colors"
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          </>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "แก้ไขหมวดหมู่ส่วนตัว" : "เพิ่มหมวดหมู่ส่วนตัว"}
            </DialogTitle>
            <DialogDescription>
              หมวดหมู่นี้จะแสดงเฉพาะในบัญชีของคุณเท่านั้น
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              {(
                [
                  { value: "EXPENSE", label: "รายจ่าย" },
                  { value: "INCOME", label: "รายรับ" },
                ] as const
              ).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setType(item.value)}
                  className={cn(
                    "py-1.5 text-sm font-medium rounded-md transition-colors",
                    type === item.value
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-name">ชื่อหมวดหมู่</Label>
              <Input
                id="cat-name"
                placeholder="เช่น กาแฟ, สัตว์เลี้ยง, ขายของออนไลน์"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>ไอคอน ({CATEGORY_ICON_LIST.length} แบบ)</Label>
              <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-44 overflow-y-auto p-1 rounded-lg border border-border/60">
                {CATEGORY_ICON_LIST.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    title={ic}
                    onClick={() => setIcon(ic)}
                    className={cn(
                      "flex items-center justify-center h-9 rounded-lg border transition-colors",
                      icon === ic
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:bg-muted"
                    )}
                  >
                    <CategoryIcon name={ic} className="size-4" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>สี</Label>
              <div className="flex flex-wrap gap-2">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={cn(
                      "size-7 rounded-full transition-transform",
                      color === c && "ring-2 ring-offset-2 ring-primary scale-110"
                    )}
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={saving}>
              {editing ? "บันทึกการแก้ไข" : "เพิ่มหมวดหมู่"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
