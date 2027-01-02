"use client";

import * as React from "react";
import Link from "next/link";
import { Pencil, Trash2, Landmark, Scale, PiggyBank, Link2 } from "lucide-react";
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
import { WalletAvatar } from "@/components/finance/bank-presets";
import { CategoryIcon } from "@/components/finance/category-icon";
import { dispatchFinanceUpdated } from "@/components/finance/quick-add-drawer";
import type {
  BankCatalogRecord,
  CategoryRecord,
  WalletWithBalance,
} from "@/modules/finance/finance.types";

export function WalletsManager() {
  const { user } = useSession();
  const isAdmin = user?.role === "ADMIN";
  const [wallets, setWallets] = React.useState<WalletWithBalance[]>([]);
  const [bankCatalog, setBankCatalog] = React.useState<BankCatalogRecord[]>([]);
  const [categories, setCategories] = React.useState<CategoryRecord[]>([]);
  const [totalBalance, setTotalBalance] = React.useState("0.00");
  const [loading, setLoading] = React.useState(true);
  const [togglingBankId, setTogglingBankId] = React.useState<string | null>(
    null
  );

  // Edit Wallet Settings Dialog (nickname, initialBalance, isSavings)
  const [editing, setEditing] = React.useState<WalletWithBalance | null>(null);
  const [name, setName] = React.useState("");
  const [initialBalance, setInitialBalance] = React.useState("0");
  const [isSavings, setIsSavings] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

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

  // Link Legacy Wallet to BankCatalog Dialog
  const [linking, setLinking] = React.useState<WalletWithBalance | null>(null);
  const [linkBankId, setLinkBankId] = React.useState("");
  const [linkingSaving, setLinkingSaving] = React.useState(false);

  const fetchWallets = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/finance/wallets", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          wallets: WalletWithBalance[];
          totalBalance: string;
          bankCatalog?: BankCatalogRecord[];
        };
        setWallets(data.wallets);
        setTotalBalance(data.totalBalance);
        setBankCatalog(data.bankCatalog ?? []);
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

  const walletByBankId = React.useMemo(() => {
    const map = new Map<string, WalletWithBalance>();
    for (const w of wallets) {
      if (w.bankId) map.set(w.bankId, w);
    }
    return map;
  }, [wallets]);

  const legacyWallets = React.useMemo(
    () => wallets.filter((w) => !w.bankId),
    [wallets]
  );

  const availableBanksToLink = React.useMemo(
    () => bankCatalog.filter((b) => !walletByBankId.has(b.id)),
    [bankCatalog, walletByBankId]
  );

  function openLinkDialog(w: WalletWithBalance) {
    setLinking(w);
    const lower = w.name.toLowerCase();
    const matched =
      availableBanksToLink.find((b) => {
        const bLower = b.name.toLowerCase();
        if (bLower === lower) return true;
        const keywords = ["kbank", "กสิกร", "scb", "ไทยพาณิชย์", "bbl", "กรุงเทพ", "ktb", "กรุงไทย", "bay", "กรุงศรี", "ttb", "ทหารไทย", "gsb", "ออมสิน", "truemoney", "เงินสด", "cash"];
        return keywords.some((kw) => lower.includes(kw) && bLower.includes(kw));
      }) ?? availableBanksToLink[0];
    setLinkBankId(matched?.id ?? "");
  }

  async function handleConfirmLink(e: React.FormEvent) {
    e.preventDefault();
    if (!linking || !linkBankId) {
      toast.error("กรุณาเลือกธนาคารระบบที่ต้องการเชื่อม");
      return;
    }

    setLinkingSaving(true);
    try {
      const res = await fetch(`/api/finance/wallets/${linking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bankId: linkBankId }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "เชื่อมบัญชีไม่สำเร็จ");
        return;
      }

      toast.success(`เชื่อม "${linking.name}" เข้ากับธนาคารระบบเรียบร้อยแล้ว`);
      setLinking(null);
      dispatchFinanceUpdated();
      await fetchWallets();
    } finally {
      setLinkingSaving(false);
    }
  }

  async function handleToggleBank(bank: BankCatalogRecord, nextActive: boolean) {
    setTogglingBankId(bank.id);
    try {
      const res = await fetch("/api/finance/wallets/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bankId: bank.id, active: nextActive }),
      });
      if (!res.ok) {
        toast.error("อัปเดตสถานะบัญชีไม่สำเร็จ");
        return;
      }
      toast.success(
        nextActive
          ? `เปิดใช้งาน "${bank.name}" เรียบร้อยแล้ว`
          : `ปิดการใช้งาน "${bank.name}" แล้ว (ข้อมูลย้อนหลังยังคงอยู่)`
      );
      dispatchFinanceUpdated();
      await fetchWallets();
    } finally {
      setTogglingBankId(null);
    }
  }

  function openEdit(w: WalletWithBalance) {
    setEditing(w);
    setName(w.name);
    setInitialBalance(String(Number(w.initialBalance)));
    setIsSavings(Boolean(w.isSavings));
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

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    if (!name.trim()) {
      toast.error("กรุณาระบุชื่อบัญชี");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/finance/wallets/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          initialBalance: initialBalance || "0",
          isSavings,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "บันทึกบัญชีไม่สำเร็จ");
        return;
      }

      toast.success("บันทึกการตั้งค่าบัญชีเรียบร้อยแล้ว");
      setEditing(null);
      dispatchFinanceUpdated();
      fetchWallets();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteLegacy(id: string) {
    const res = await fetch(`/api/finance/wallets/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("ลบบัญชีเรียบร้อยแล้ว");
      dispatchFinanceUpdated();
      fetchWallets();
    } else {
      toast.error("ลบบัญชีไม่สำเร็จ");
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Landmark className="size-4" />
              เลือกบัญชีธนาคารที่ต้องการใช้งาน
            </CardTitle>
            <CardDescription>
              เปิดสวิตช์เลือกธนาคารที่คุณใช้งานจริง พร้อมตั้งยอดเงินและกำหนดบัญชีเงินเก็บส่วนตัว
            </CardDescription>
          </div>
          {isAdmin && (
            <Link
              href="/admin/banks"
              className="text-xs text-primary hover:underline shrink-0"
            >
              จัดการธนาคารระบบ →
            </Link>
          )}
        </CardHeader>

        <CardContent className="space-y-3">
          {loading ? (
            <p className="text-xs text-muted-foreground">กำลังโหลดบัญชี...</p>
          ) : (
            <>
              <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  ยอดรวมทุกบัญชีที่เปิดใช้งาน ({wallets.length} บัญชี)
                </span>
                <span className="font-bold text-sm tabular-nums">
                  {formatTHB(totalBalance)}
                </span>
              </div>

              {bankCatalog.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground space-y-2">
                  <p>ยังไม่มีรายชื่อธนาคารที่เปิดใช้งานในระบบ</p>
                  {isAdmin && (
                    <Link
                      href="/admin/banks"
                      className="inline-block text-primary hover:underline font-medium"
                    >
                      ไปเพิ่มธนาคารและอัปโหลดโลโก้ที่หน้า Admin →
                    </Link>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-border rounded-lg border">
                  {bankCatalog.map((bank) => {
                    const matched = walletByBankId.get(bank.id);
                    const isEnabled = Boolean(matched);
                    const isBusy = togglingBankId === bank.id;

                    return (
                      <div
                        key={bank.id}
                        className={cn(
                          "flex flex-col sm:flex-row sm:items-center justify-between p-3 gap-2.5",
                          !isEnabled && "opacity-75"
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <WalletAvatar
                            name={matched?.name ?? bank.name}
                            color={bank.color}
                            logoUrl={bank.logoUrl}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-medium truncate">
                                {matched?.name ?? bank.name}
                              </span>
                              {matched?.isSavings && (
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
                              {matched
                                ? `ยอดตั้งต้น ${formatTHB(matched.initialBalance, { decimals: 0 })}`
                                : "ยังไม่ได้เปิดใช้งาน"}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                          {matched && (
                            <span
                              className={cn(
                                "text-sm font-semibold tabular-nums",
                                Number(matched.currentBalance) < 0
                                  ? "text-rose-600 dark:text-rose-400"
                                  : matched.isSavings
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-foreground"
                              )}
                            >
                              {formatTHB(matched.currentBalance)}
                            </span>
                          )}

                          <div className="flex items-center gap-1.5">
                            {matched && (
                              <>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-[11px] gap-1"
                                  onClick={() => openAdjust(matched)}
                                >
                                  <Scale className="size-3" />
                                  ปรับยอด
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-7"
                                  aria-label="ตั้งค่าบัญชี"
                                  onClick={() => openEdit(matched)}
                                >
                                  <Pencil className="size-3.5" />
                                </Button>
                              </>
                            )}
                            <Switch
                              checked={isEnabled}
                              disabled={isBusy}
                              onCheckedChange={(checked) =>
                                handleToggleBank(bank, checked)
                              }
                              aria-label={`เปิด/ปิด ${bank.name}`}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Legacy Personal Wallets (created before Bank Catalog) */}
      {legacyWallets.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              บัญชีเดิมของคุณ ({legacyWallets.length})
            </CardTitle>
            <CardDescription className="text-xs">
              บัญชีที่สร้างไว้ก่อนระบบธนาคารกลาง สามารถใช้งานต่อ ปรับยอด หรือลบออกได้
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border rounded-lg border">
              {legacyWallets.map((w) => (
                <div
                  key={w.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-2.5 gap-2"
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

                  <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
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
                    <div className="flex items-center gap-1 flex-wrap">
                      {availableBanksToLink.length > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-[11px] gap-1 border-primary/40 text-primary hover:bg-primary/10"
                          onClick={() => openLinkDialog(w)}
                        >
                          <Link2 className="size-3" />
                          เชื่อมธนาคารระบบ
                        </Button>
                      )}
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
                        onClick={() => handleDeleteLegacy(w.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Edit Personal Wallet Settings Dialog */}
      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>ตั้งค่าบัญชีส่วนตัว</DialogTitle>
            <DialogDescription>
              ปรับชื่อเรียก ยอดเงินตั้งต้น หรือกำหนดให้เป็นบัญชีเงินเก็บ
            </DialogDescription>
          </DialogHeader>

          {editing && (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <WalletAvatar
                  name={editing.name}
                  color={editing.color}
                  logoUrl={editing.logoUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">
                    {editing.name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    ยอดคงเหลือปัจจุบัน {formatTHB(editing.currentBalance)}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wallet-name">ชื่อแสดงผล</Label>
                <Input
                  id="wallet-name"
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

              <Button type="submit" className="w-full" disabled={saving}>
                บันทึกการตั้งค่า
              </Button>
            </form>
          )}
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

      {/* Link Legacy Wallet to BankCatalog Dialog */}
      <Dialog
        open={Boolean(linking)}
        onOpenChange={(open) => {
          if (!open) setLinking(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เชื่อมบัญชีเดิมเข้ากับธนาคารระบบ</DialogTitle>
            <DialogDescription>
              ยอดเงินคงเหลือ ประวัติรายการย้อนหลัง และสถานะเงินเก็บจะอยู่ครบ 100% พร้อมรับรูปโลโก้จากระบบทันที
            </DialogDescription>
          </DialogHeader>

          {linking && (() => {
            const selectedBank = availableBanksToLink.find(
              (b) => b.id === linkBankId
            );

            return (
              <form onSubmit={handleConfirmLink} className="space-y-4">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 p-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <WalletAvatar
                      name={linking.name}
                      color={linking.color}
                      logoUrl={linking.logoUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {linking.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        บัญชีเดิมของคุณ
                      </div>
                    </div>
                  </div>
                  <div className="text-sm font-bold tabular-nums shrink-0">
                    {formatTHB(linking.currentBalance)}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>เลือกธนาคารระบบที่ต้องการเชื่อม</Label>
                  <Select
                    value={linkBankId}
                    onValueChange={(v) => setLinkBankId(v ?? "")}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {selectedBank ? (
                          <span className="inline-flex items-center gap-2">
                            <WalletAvatar
                              name={selectedBank.name}
                              color={selectedBank.color}
                              logoUrl={selectedBank.logoUrl}
                              size="sm"
                            />
                            <span>{selectedBank.name}</span>
                          </span>
                        ) : (
                          "เลือกธนาคารระบบ"
                        )}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {availableBanksToLink.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          <span className="inline-flex items-center gap-2">
                            <WalletAvatar
                              name={b.name}
                              color={b.color}
                              logoUrl={b.logoUrl}
                              size="sm"
                            />
                            <span>{b.name}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setLinking(null)}
                    disabled={linkingSaving}
                  >
                    ยกเลิก
                  </Button>
                  <Button type="submit" disabled={linkingSaving || !linkBankId}>
                    {linkingSaving ? "กำลังเชื่อม..." : "ยืนยันเชื่อมบัญชี"}
                  </Button>
                </div>
              </form>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
