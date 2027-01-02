"use client";

import * as React from "react";
import { Landmark, Plus, Pencil, Trash2, Upload, X, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useSession } from "@/components/providers/session-provider";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  BANK_PRESETS,
  WalletAvatar,
  compressLogoFile,
} from "@/components/finance/bank-presets";
import type { BankCatalogRecord } from "@/modules/finance/finance.types";

const COLOR_SWATCHES = [
  "#138f2d",
  "#4e2a84",
  "#1ba5e1",
  "#1e4598",
  "#d97706",
  "#0056ff",
  "#eb198d",
  "#ff6c00",
  "#10b981",
  "#475569",
];

export function BanksAdminClient() {
  const { user } = useSession();
  const [banks, setBanks] = React.useState<BankCatalogRecord[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<BankCatalogRecord | null>(null);
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState("#138f2d");
  const [logoUrl, setLogoUrl] = React.useState<string | null>(null);
  const [isActive, setIsActive] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const fetchBanks = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/banks", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { banks: BankCatalogRecord[] };
        setBanks(data.banks);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (user?.role === "ADMIN") {
      fetchBanks();
    } else {
      setLoading(false);
    }
  }, [user?.role, fetchBanks]);

  if (user && user.role !== "ADMIN") {
    return (
      <Card>
        <CardContent className="py-12 text-center space-y-2">
          <ShieldAlert className="size-8 mx-auto text-destructive" />
          <p className="text-sm font-medium">เฉพาะผู้ดูแลระบบเท่านั้น</p>
        </CardContent>
      </Card>
    );
  }

  function openCreate() {
    setEditing(null);
    setName("");
    setColor("#138f2d");
    setLogoUrl(null);
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(bank: BankCatalogRecord) {
    setEditing(bank);
    setName(bank.name);
    setColor(bank.color ?? "#138f2d");
    setLogoUrl(bank.logoUrl ?? null);
    setIsActive(bank.isActive);
    setDialogOpen(true);
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressLogoFile(file);
      setLogoUrl(compressed);
      toast.success("อัปโหลดรูปโลโก้แล้ว");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "อัปโหลดรูปไม่สำเร็จ");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("กรุณาระบุชื่อธนาคาร");
      return;
    }

    setSaving(true);
    try {
      const url = editing ? `/api/admin/banks/${editing.id}` : "/api/admin/banks";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          color,
          logoUrl,
          isActive,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "บันทึกธนาคารไม่สำเร็จ");
        return;
      }

      toast.success(
        editing ? "แก้ไขข้อมูลธนาคารแล้ว" : "เพิ่มธนาคารเข้าระบบแล้ว"
      );
      setDialogOpen(false);
      fetchBanks();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(bank: BankCatalogRecord) {
    const res = await fetch(`/api/admin/banks/${bank.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !bank.isActive }),
    });
    if (res.ok) {
      toast.success(
        !bank.isActive
          ? `เปิดใช้งาน "${bank.name}" ให้ผู้ใช้เลือกได้แล้ว`
          : `ปิดการแสดงผล "${bank.name}" แล้ว`
      );
      fetchBanks();
    } else {
      toast.error("เปลี่ยนสถานะไม่สำเร็จ");
    }
  }

  async function handleDelete(bank: BankCatalogRecord) {
    const res = await fetch(`/api/admin/banks/${bank.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast.success(`ลบ "${bank.name}" ออกจากรายการกลางแล้ว`);
      fetchBanks();
    } else {
      toast.error("ลบธนาคารไม่สำเร็จ");
    }
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Landmark className="size-6 text-primary" />
            จัดการธนาคารในระบบ (Admin)
          </h1>
          <p className="text-sm text-muted-foreground">
            เพิ่มธนาคารและอัปโหลดรูปโลโก้กลาง ผู้ใช้งานทุกคนจะเห็นธนาคารที่เปิดใช้งานและเลือกเปิดใช้เองได้
          </p>
        </div>
        <Button size="sm" className="gap-1.5 self-start sm:self-auto" onClick={openCreate}>
          <Plus className="size-4" />
          เพิ่มธนาคาร
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            รายชื่อธนาคารทั้งหมด ({banks.length})
          </CardTitle>
          <CardDescription>
            ธนาคารที่เปิดสวิตช์อยู่จะแสดงในหน้าตั้งค่าบัญชีของผู้ใช้งานทุกคนพร้อมรูปโลโก้ที่อัปโหลดไว้
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2.5">
              <Skeleton className="h-14 rounded-lg" />
              <Skeleton className="h-14 rounded-lg" />
              <Skeleton className="h-14 rounded-lg" />
            </div>
          ) : banks.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground space-y-2">
              <p>ยังไม่มีธนาคารในรายการกลาง</p>
              <Button size="sm" variant="outline" onClick={openCreate}>
                + เพิ่มธนาคารแรก (เช่น KBank, SCB, เงินสด)
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-lg border">
              {banks.map((bank) => (
                <div
                  key={bank.id}
                  className={cn(
                    "flex items-center justify-between gap-3 p-3",
                    !bank.isActive && "opacity-60"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <WalletAvatar
                      name={bank.name}
                      color={bank.color}
                      logoUrl={bank.logoUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium truncate">
                          {bank.name}
                        </span>
                        <Badge
                          variant={bank.isActive ? "secondary" : "outline"}
                          className={cn(
                            "text-[10px]",
                            bank.isActive &&
                              "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          )}
                        >
                          {bank.isActive ? "Active" : "ปิดอยู่"}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {bank.logoUrl ? "มีรูปโลโก้แล้ว" : "ใช้ไอคอนสีตัวอักษร"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Switch
                      checked={bank.isActive}
                      onCheckedChange={() => handleToggleActive(bank)}
                      aria-label={`เปิด/ปิด ${bank.name}`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="แก้ไข"
                      onClick={() => openEdit(bank)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive hover:text-destructive"
                      aria-label="ลบ"
                      onClick={() => handleDelete(bank)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? "แก้ไขข้อมูลธนาคาร" : "เพิ่มธนาคารเข้าระบบ"}
            </DialogTitle>
            <DialogDescription>
              รูปโลโก้และชื่อที่ตั้งไว้จะแสดงให้ผู้ใช้งานทุกคนเห็นเมื่อเลือกเปิดใช้งาน
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {!editing && (
              <div className="space-y-1.5">
                <Label className="text-xs">เลือกด่วน (ธนาคารไทย & กระเป๋า)</Label>
                <div className="flex flex-wrap gap-1.5">
                  {BANK_PRESETS.map((preset) => (
                    <button
                      key={preset.code}
                      type="button"
                      onClick={() => {
                        setName(preset.name);
                        setColor(preset.color);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs hover:bg-muted transition-colors"
                    >
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: preset.color }}
                      />
                      {preset.code === "CASH" ? "เงินสด" : preset.code}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>รูปโลโก้ธนาคาร</Label>
              <div className="flex items-center gap-3">
                <WalletAvatar
                  name={name || "B"}
                  color={color}
                  logoUrl={logoUrl}
                  size="lg"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={handleLogoFileChange}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="size-3.5" />
                    อัปโหลดโลโก้
                  </Button>
                  {logoUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="gap-1 text-xs text-destructive"
                      onClick={() => setLogoUrl(null)}
                    >
                      <X className="size-3.5" />
                      ลบรูป
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                รองรับ PNG, JPG, WebP (ย่อขนาดเป็น 96×96 อัตโนมัติ)
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-bank-name">ชื่อธนาคาร / กระเป๋าเงิน</Label>
              <Input
                id="admin-bank-name"
                placeholder="เช่น KBank (กสิกรไทย), SCB, กรุงไทย, เงินสด"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>สีประจำธนาคาร (แสดงเมื่อไม่มีรูปโลโก้)</Label>
              <div className="flex flex-wrap gap-2">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={cn(
                      "size-6 rounded-full transition-transform",
                      color === c && "ring-2 ring-offset-2 ring-primary scale-110"
                    )}
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2.5">
              <div className="space-y-0.5">
                <Label
                  htmlFor="admin-bank-active"
                  className="text-xs font-medium cursor-pointer"
                >
                  เปิดให้ผู้ใช้งานเลือกใช้ (Active)
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  หากปิดไว้ ผู้ใช้งานจะไม่เห็นธนาคารนี้ในรายการเลือก
                </p>
              </div>
              <Switch
                id="admin-bank-active"
                checked={isActive}
                onCheckedChange={setIsActive}
              />
            </div>

            <Button type="submit" className="w-full" disabled={saving}>
              {editing ? "บันทึกการแก้ไข" : "เพิ่มธนาคาร"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
