"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Landmark, Upload, X, Scale, PiggyBank } from "lucide-react";
import { toast } from "sonner";
import { formatTHB } from "@/lib/money";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  BANK_PRESETS,
  WalletAvatar,
  compressLogoFile,
} from "@/components/finance/bank-presets";
import { CategoryIcon } from "@/components/finance/category-icon";
import { dispatchFinanceUpdated } from "@/components/finance/quick-add-drawer";
import type {
  CategoryRecord,
  WalletWithBalance,
} from "@/modules/finance/finance.types";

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

export function WalletsManager() {
  const { user } = useSession();
  const isAdmin = user?.role === "ADMIN";
  const [wallets, setWallets] = React.useState<WalletWithBalance[]>([]);
  const [categories, setCategories] = React.useState<CategoryRecord[]>([]);
  const [totalBalance, setTotalBalance] = React.useState("0.00");
  const [loading, setLoading] = React.useState(true);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<WalletWithBalance | null>(null);
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState("#138f2d");
  const [logoUrl, setLogoUrl] = React.useState<string | null>(null);
  const [initialBalance, setInitialBalance] = React.useState("0");
  const [isSavings, setIsSavings] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Balance Reconciliation Dialog
  const [adjusting, setAdjusting] = React.useState<WalletWithBalance | null>(
    null
  );
  const [actualBalance, setActualBalance] = React.useState("");
  const [adjustMode, setAdjustMode] = React.useState<
    "ADJUST_INITIAL" | "CREATE_TRANSACTION"
  >("ADJUST_INITIAL");
  const [adjustCategoryId, setAdjustCategoryId] = React.useState("");
  const [adjustNote, setAdjustNote] = React.useState("");
  const [adjustSaving, setAdjustSaving] = React.useState(false);

  const fetchWallets = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/finance/wallets", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          wallets: WalletWithBalance[];
          totalBalance: string;
        };
        setWallets(data.wallets);
        setTotalBalance(data.totalBalance);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchWallets();
    fetch("/api/finance/meta", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { categories?: CategoryRecord[] } | null) => {
        if (data?.categories) {
          setCategories(data.categories);
        }
      });
  }, [fetchWallets]);

  function openCreate() {
    setEditing(null);
    setName("");
    setColor("#138f2d");
    setLogoUrl(null);
    setInitialBalance("0");
    setIsSavings(false);
    setDialogOpen(true);
  }

  function openEdit(w: WalletWithBalance) {
    setEditing(w);
    setName(w.name);
    setColor(w.color ?? "#138f2d");
    setLogoUrl(w.logoUrl ?? null);
    setInitialBalance(String(Number(w.initialBalance)));
    setIsSavings(Boolean(w.isSavings));
    setDialogOpen(true);
  }

  function openAdjust(w: WalletWithBalance) {
    setAdjusting(w);
    setActualBalance(String(Number(w.currentBalance)));
    setAdjustMode("ADJUST_INITIAL");
    setAdjustCategoryId("");
    setAdjustNote("");
  }

  const adjustDiff = React.useMemo(() => {
    if (!adjusting) return 0;
    const parsed = Number(actualBalance);
    if (actualBalance.trim() === "" || Number.isNaN(parsed)) return 0;
    return parsed - Number(adjusting.currentBalance);
  }, [adjusting, actualBalance]);

  const adjustTxType: "INCOME" | "EXPENSE" =
    adjustDiff >= 0 ? "INCOME" : "EXPENSE";

  const adjustCategories = React.useMemo(
    () => categories.filter((c) => c.type === adjustTxType),
    [categories, adjustTxType]
  );

  React.useEffect(() => {
    if (adjustMode !== "CREATE_TRANSACTION") return;
    if (adjustCategories.some((c) => c.id === adjustCategoryId)) return;
    const preferred =
      adjustCategories.find((c) => c.name.includes("อื่นๆ")) ||
      adjustCategories[0];
    setAdjustCategoryId(preferred?.id ?? "");
  }, [adjustMode, adjustCategories, adjustCategoryId]);

  async function handleConfirmAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjusting) return;
    if (actualBalance.trim() === "" || Number.isNaN(Number(actualBalance))) {
      toast.error("กรุณาระบุยอดเงินจริงในบัญชีให้ถูกต้อง");
      return;
    }

    setAdjustSaving(true);
    try {
      const res = await fetch(`/api/finance/wallets/${adjusting.id}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actualBalance: actualBalance.trim(),
          mode: adjustMode,
          categoryId:
            adjustMode === "CREATE_TRANSACTION" && adjustCategoryId
              ? adjustCategoryId
              : undefined,
          note:
            adjustMode === "CREATE_TRANSACTION" && adjustNote.trim()
              ? adjustNote.trim()
              : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "ปรับยอดบัญชีไม่สำเร็จ");
        return;
      }

      toast.success(
        data.message ??
          `ปรับยอด "${adjusting.name}" เป็น ${formatTHB(actualBalance)} เรียบร้อยแล้ว`
      );
      setAdjusting(null);
      dispatchFinanceUpdated();
      fetchWallets();
    } finally {
      setAdjustSaving(false);
    }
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
      toast.error("กรุณาระบุชื่อบัญชีธนาคารหรือกระเป๋าเงิน");
      return;
    }

    setSaving(true);
    try {
      const url = editing
        ? `/api/finance/wallets/${editing.id}`
        : "/api/finance/wallets";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          color,
          logoUrl,
          initialBalance: initialBalance || "0",
          isSavings,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "บันทึกบัญชีไม่สำเร็จ");
        return;
      }

      toast.success(
        editing ? "แก้ไขบัญชีเรียบร้อยแล้ว" : "เพิ่มบัญชีธนาคารเรียบร้อยแล้ว"
      );
      setDialogOpen(false);
      fetchWallets();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/finance/wallets/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("ลบบัญชีเรียบร้อยแล้ว");
      fetchWallets();
    } else {
      toast.error("ลบบัญชีไม่สำเร็จ");
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <Landmark className="size-4" />
            จัดการบัญชีธนาคาร / กระเป๋าเงิน
          </CardTitle>
          <CardDescription>
            เพิ่ม แก้ไข หรือลบบัญชีธนาคารส่วนตัว (KBank, SCB, กรุงไทย, เงินสด) พร้อมอัปโหลดโลโก้และดูยอดคงเหลือจริง
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" className="gap-1" onClick={openCreate}>
          <Plus className="size-3.5" />
          เพิ่มบัญชี
        </Button>
      </CardHeader>

      <CardContent className="space-y-3">
        {loading ? (
          <p className="text-xs text-muted-foreground">กำลังโหลดบัญชี...</p>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                ยอดรวมทุกบัญชี ({wallets.length} บัญชี)
              </span>
              <span className="font-bold text-sm tabular-nums">
                {formatTHB(totalBalance)}
              </span>
            </div>

            {wallets.length === 0 ? (
              <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                ยังไม่มีบัญชี กดปุ่ม &ldquo;เพิ่มบัญชี&rdquo; เพื่อเริ่มเพิ่มธนาคารหรือเงินสด
              </div>
            ) : (
              <div className="divide-y divide-border rounded-lg border">
                {wallets.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between p-2.5 gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <WalletAvatar
                        name={w.name}
                        color={w.color}
                        logoUrl={w.logoUrl}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-medium truncate">
                            {w.name}
                          </span>
                          {w.isSavings && (
                            <Badge
                              variant="secondary"
                              className="text-[10px] gap-0.5 px-1.5 py-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            >
                              <PiggyBank className="size-2.5" />
                              เงินเก็บ
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          ยอดตั้งต้น {formatTHB(w.initialBalance, { decimals: 0 })}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={cn(
                          "text-sm font-semibold tabular-nums mr-1",
                          Number(w.currentBalance) < 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-foreground"
                        )}
                      >
                        {formatTHB(w.currentBalance)}
                      </span>
                      {(w.userId === user?.id || isAdmin) && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-[11px] gap-1"
                            onClick={() => openAdjust(w)}
                          >
                            <Scale className="size-3" />
                            ปรับยอด
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            aria-label="แก้ไข"
                            onClick={() => openEdit(w)}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7 text-destructive hover:text-destructive"
                            aria-label="ลบ"
                            onClick={() => handleDelete(w.id)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? "แก้ไขบัญชีธนาคาร / กระเป๋าเงิน" : "เพิ่มบัญชีธนาคาร / กระเป๋าเงิน"}
            </DialogTitle>
            <DialogDescription>
              เลือกจากธนาคารยอดนิยม หรือตั้งชื่อและอัปโหลดรูปโลโก้ธนาคารเองได้
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {/* Quick Thai Bank Presets */}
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

            {/* Logo Upload + Preview */}
            <div className="space-y-1.5">
              <Label>รูปโลโก้ธนาคาร (ไม่บังคับ)</Label>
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
                รองรับ PNG, JPG, WebP (ระบบจะย่อขนาดเป็น 96×96 อัตโนมัติ)
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wallet-name">ชื่อบัญชี / กระเป๋าเงิน</Label>
              <Input
                id="wallet-name"
                placeholder="เช่น KBank (กสิกรไทย), SCB, กรุงไทย, เงินสด"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wallet-init">ยอดเงินตั้งต้น (บาท)</Label>
              <Input
                id="wallet-init"
                type="number"
                inputMode="decimal"
                step="0.01"
                placeholder="0"
                value={initialBalance}
                onChange={(e) => setInitialBalance(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2.5">
              <div className="space-y-0.5">
                <Label
                  htmlFor="wallet-is-savings"
                  className="text-xs font-medium cursor-pointer flex items-center gap-1.5"
                >
                  <PiggyBank className="size-3.5 text-emerald-500" />
                  ตั้งเป็นบัญชีเงินเก็บ (Savings)
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  เมื่อโอนเงินเข้า/ออกจากบัญชีนี้ ระบบจะบันทึกฝาก/ถอนเข้าหน้าเงินเก็บให้อัตโนมัติ
                </p>
              </div>
              <Switch
                id="wallet-is-savings"
                checked={isSavings}
                onCheckedChange={setIsSavings}
              />
            </div>

            <div className="space-y-1.5">
              <Label>สีประจำบัญชี (แสดงเมื่อไม่ได้อัปโหลดโลโก้)</Label>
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

            <Button type="submit" className="w-full" disabled={saving}>
              {editing ? "บันทึกการแก้ไข" : "เพิ่มบัญชี"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Balance Reconciliation Dialog */}
      <Dialog
        open={Boolean(adjusting)}
        onOpenChange={(open) => {
          if (!open) setAdjusting(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>ปรับยอดคงเหลือจริง</DialogTitle>
            <DialogDescription>
              กรอกยอดเงินล่าสุดจากแอปธนาคาร ระบบจะคำนวณส่วนต่างและปรับยอดให้ตรงทันที
            </DialogDescription>
          </DialogHeader>

          {adjusting && (() => {
            const selectedAdjustCat = adjustCategories.find(
              (c) => c.id === adjustCategoryId
            );

            return (
              <form onSubmit={handleConfirmAdjust} className="space-y-4">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <WalletAvatar
                      name={adjusting.name}
                      color={adjusting.color}
                      logoUrl={adjusting.logoUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {adjusting.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        ยอดในระบบปัจจุบัน
                      </div>
                    </div>
                  </div>
                  <div className="text-base font-bold tabular-nums shrink-0">
                    {formatTHB(adjusting.currentBalance)}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="adjust-actual">
                    ยอดเงินจริงล่าสุดในบัญชี (บาท)
                  </Label>
                  <Input
                    id="adjust-actual"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    placeholder="เช่น 15420.50"
                    value={actualBalance}
                    onChange={(e) => setActualBalance(e.target.value)}
                  />
                  {adjustDiff !== 0 ? (
                    <p
                      className={cn(
                        "text-xs font-medium tabular-nums",
                        adjustDiff > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      )}
                    >
                      ส่วนต่าง: {adjustDiff > 0 ? "+" : ""}
                      {formatTHB(adjustDiff)}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      ยอดตรงกับในระบบปัจจุบันอยู่แล้ว
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs">วิธีการปรับยอด</Label>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setAdjustMode("ADJUST_INITIAL")}
                      className={cn(
                        "w-full text-left rounded-lg border p-3 transition-colors",
                        adjustMode === "ADJUST_INITIAL"
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-muted/40"
                      )}
                    >
                      <div className="text-xs font-semibold">
                        ปรับยอดตั้งต้นอัตโนมัติ (แนะนำ)
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        ยอดบัญชีตรงทันที โดยไม่ทำให้กราฟรายรับ-รายจ่ายและงบเดือนนี้เพี้ยน
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAdjustMode("CREATE_TRANSACTION")}
                      className={cn(
                        "w-full text-left rounded-lg border p-3 transition-colors",
                        adjustMode === "CREATE_TRANSACTION"
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-muted/40"
                      )}
                    >
                      <div className="text-xs font-semibold">
                        ลงรายการปรับยอดในวันนี้ ({adjustDiff >= 0 ? "รายรับ" : "รายจ่าย"})
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        สร้างรายการส่วนต่างเก็บประวัติไว้ในหน้ารายการ (มีผลกับยอดเดือนนี้)
                      </div>
                    </button>
                  </div>
                </div>

                {adjustMode === "CREATE_TRANSACTION" && adjustDiff !== 0 && (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1.5">
                      <Label>
                        หมวดหมู่ ({adjustTxType === "INCOME" ? "รายรับ" : "รายจ่าย"})
                      </Label>
                      <Select
                        value={adjustCategoryId}
                        onValueChange={(v) => setAdjustCategoryId(v ?? "")}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {selectedAdjustCat ? (
                              <span className="inline-flex items-center gap-2">
                                <span
                                  className="size-4 rounded-full flex items-center justify-center text-white shrink-0"
                                  style={{
                                    backgroundColor: selectedAdjustCat.color,
                                  }}
                                >
                                  <CategoryIcon
                                    name={selectedAdjustCat.icon}
                                    className="size-2.5"
                                  />
                                </span>
                                <span>{selectedAdjustCat.name}</span>
                              </span>
                            ) : (
                              "เลือกหมวดหมู่"
                            )}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {adjustCategories.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              <span className="inline-flex items-center gap-2">
                                <span
                                  className="size-4 rounded-full flex items-center justify-center text-white shrink-0"
                                  style={{ backgroundColor: c.color }}
                                >
                                  <CategoryIcon
                                    name={c.icon}
                                    className="size-2.5"
                                  />
                                </span>
                                <span>{c.name}</span>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="adjust-note">หมายเหตุ (ไม่บังคับ)</Label>
                      <Input
                        id="adjust-note"
                        placeholder="ปรับยอดบัญชีให้ตรงกับยอดจริง"
                        value={adjustNote}
                        onChange={(e) => setAdjustNote(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAdjusting(null)}
                    disabled={adjustSaving}
                  >
                    ยกเลิก
                  </Button>
                  <Button
                    type="submit"
                    disabled={adjustSaving || adjustDiff === 0}
                  >
                    {adjustSaving ? "กำลังปรับยอด..." : "ยืนยันปรับยอด"}
                  </Button>
                </div>
              </form>
            );
          })()}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
