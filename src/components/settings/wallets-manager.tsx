"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, Landmark, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { formatTHB } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useSession } from "@/components/providers/session-provider";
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
  BANK_PRESETS,
  WalletAvatar,
  compressLogoFile,
} from "@/components/finance/bank-presets";
import type { WalletWithBalance } from "@/modules/finance/finance.types";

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
  const [totalBalance, setTotalBalance] = React.useState("0.00");
  const [loading, setLoading] = React.useState(true);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<WalletWithBalance | null>(null);
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState("#138f2d");
  const [logoUrl, setLogoUrl] = React.useState<string | null>(null);
  const [initialBalance, setInitialBalance] = React.useState("0");
  const [saving, setSaving] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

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
  }, [fetchWallets]);

  function openCreate() {
    setEditing(null);
    setName("");
    setColor("#138f2d");
    setLogoUrl(null);
    setInitialBalance("0");
    setDialogOpen(true);
  }

  function openEdit(w: WalletWithBalance) {
    setEditing(w);
    setName(w.name);
    setColor(w.color ?? "#138f2d");
    setLogoUrl(w.logoUrl ?? null);
    setInitialBalance(String(Number(w.initialBalance)));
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
            บัญชีธนาคาร / กระเป๋าเงิน (ใช้ร่วมกันทุกคน)
          </CardTitle>
          <CardDescription>
            {isAdmin
              ? "แอดมินเพิ่ม/แก้ไขบัญชีธนาคารและอัปโหลดโลโก้ให้ทุกคนใช้งานร่วมกัน (ยอดเงินแยกตามบัญชีของแต่ละคน)"
              : "รายชื่อบัญชีธนาคารกลางที่แอดมินตั้งค่าไว้ (ยอดคงเหลือด้านล่างคำนวณจากรายการของคุณเท่านั้น)"}
          </CardDescription>
        </div>
        {isAdmin && (
          <Button size="sm" variant="outline" className="gap-1" onClick={openCreate}>
            <Plus className="size-3.5" />
            เพิ่มบัญชี
          </Button>
        )}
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
                        <div className="text-sm font-medium truncate">
                          {w.name}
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
                      {isAdmin && (
                        <>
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
    </Card>
  );
}
