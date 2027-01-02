"use client";

import * as React from "react";
import {
  Plus,
  CalendarClock,
  Trash2,
  Pencil,
  AlertCircle,
  CheckCircle2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatThaiDate,
  formatThaiMonthYear,
  getCurrentMonthYear,
  nowBangkok,
} from "@/lib/date";
import { formatTHB, sumMoney } from "@/lib/money";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { WalletAvatar } from "@/components/finance/bank-presets";
import { CategoryIcon } from "@/components/finance/category-icon";
import { dispatchFinanceUpdated } from "@/components/finance/quick-add-drawer";
import type {
  CategoryRecord,
  SubscriptionRecord,
  WalletWithBalance,
} from "@/modules/finance/finance.types";

const NO_WALLET_VALUE = "__none__";

function getNextBillingInfo(dueDay: number) {
  const today = nowBangkok().startOf("day");
  const thisMonthDay = Math.min(dueDay, today.daysInMonth());
  let nextDate = today.date(thisMonthDay);
  if (nextDate.isBefore(today, "day")) {
    const nextMonth = today.add(1, "month");
    nextDate = nextMonth.date(Math.min(dueDay, nextMonth.daysInMonth()));
  }
  const daysLeft = nextDate.diff(today, "day");
  return {
    nextDateLabel: formatThaiDate(nextDate),
    daysLeft,
  };
}

export function SubscriptionsClient() {
  const { user } = useSession();
  const currentMonthYear = React.useMemo(
    () => getCurrentMonthYear(user?.billingCycleDay ?? 1),
    [user?.billingCycleDay]
  );

  const [items, setItems] = React.useState<SubscriptionRecord[]>([]);
  const [wallets, setWallets] = React.useState<WalletWithBalance[]>([]);
  const [expenseCategories, setExpenseCategories] = React.useState<
    CategoryRecord[]
  >([]);
  const [loading, setLoading] = React.useState(true);

  // Create / Edit Dialog
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SubscriptionRecord | null>(null);
  const [name, setName] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [dueDay, setDueDay] = React.useState("1");
  const [categoryId, setCategoryId] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);

  // Pay Dialog
  const [payingSub, setPayingSub] = React.useState<SubscriptionRecord | null>(
    null
  );
  const [payAmount, setPayAmount] = React.useState<string>("");
  const [payNote, setPayNote] = React.useState<string>("");
  const [payMarkOnly, setPayMarkOnly] = React.useState<boolean>(false);
  const [payWalletId, setPayWalletId] = React.useState<string>(NO_WALLET_VALUE);
  const [payCategoryId, setPayCategoryId] = React.useState<string>("");
  const [paying, setPaying] = React.useState(false);

  const fetchSubs = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/subscriptions", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          subscriptions: SubscriptionRecord[];
        };
        setItems(data.subscriptions);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMeta = React.useCallback(async () => {
    const res = await fetch("/api/finance/meta", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as {
        categories: CategoryRecord[];
        wallets: WalletWithBalance[];
      };
      setExpenseCategories(data.categories.filter((c) => c.type === "EXPENSE"));
      setWallets(data.wallets ?? []);
    }
  }, []);

  React.useEffect(() => {
    fetchSubs();
    fetchMeta();
  }, [fetchSubs, fetchMeta]);

  const { activeTotal, paidTotal, unpaidTotal, paidCount, unpaidCount } =
    React.useMemo(() => {
      const active = items.filter((i) => i.isActive);
      const paid = active.filter((i) => i.lastPaidMonth === currentMonthYear);
      const unpaid = active.filter((i) => i.lastPaidMonth !== currentMonthYear);
      return {
        activeTotal: sumMoney(active.map((i) => i.amount)),
        paidTotal: sumMoney(paid.map((i) => i.amount)),
        unpaidTotal: sumMoney(unpaid.map((i) => i.amount)),
        paidCount: paid.length,
        unpaidCount: unpaid.length,
      };
    }, [items, currentMonthYear]);

  function getDefaultExpenseCategoryId() {
    const preferred =
      expenseCategories.find(
        (c) => c.name.includes("บิล") || c.name.includes("ที่อยู่อาศัย")
      ) || expenseCategories[0];
    return preferred?.id ?? "";
  }

  function openCreate() {
    setEditing(null);
    setName("");
    setAmount("");
    setDueDay("1");
    setCategoryId(getDefaultExpenseCategoryId());
    setDialogOpen(true);
  }

  function openEdit(sub: SubscriptionRecord) {
    setEditing(sub);
    setName(sub.name);
    setAmount(String(Number(sub.amount)));
    setDueDay(String(sub.dueDay));
    setCategoryId(sub.categoryId ?? getDefaultExpenseCategoryId());
    setDialogOpen(true);
  }

  function openPayDialog(sub: SubscriptionRecord) {
    setPayingSub(sub);
    setPayAmount(String(Number(sub.amount)));
    setPayNote("");
    setPayMarkOnly(false);
    setPayWalletId(wallets[0]?.id ?? NO_WALLET_VALUE);
    const preferredCat =
      (sub.categoryId
        ? expenseCategories.find((c) => c.id === sub.categoryId)
        : undefined) ||
      expenseCategories.find(
        (c) => c.name.includes("บิล") || c.name.includes("ที่อยู่อาศัย")
      ) ||
      expenseCategories[0];
    setPayCategoryId(preferredCat?.id ?? "");
  }

  async function handleConfirmPay(e: React.FormEvent) {
    e.preventDefault();
    if (!payingSub) return;

    if (!payMarkOnly && (!payAmount || Number(payAmount) <= 0)) {
      toast.error("กรุณากรอกจำนวนเงินที่จ่ายจริงให้ถูกต้อง");
      return;
    }

    setPaying(true);
    try {
      const res = await fetch(`/api/subscriptions/${payingSub.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          payMarkOnly
            ? {
                markOnly: true,
                monthYear: currentMonthYear,
              }
            : {
                walletId: payWalletId === NO_WALLET_VALUE ? null : payWalletId,
                categoryId: payCategoryId || undefined,
                amount: payAmount,
                note: payNote.trim() || undefined,
                monthYear: currentMonthYear,
              }
        ),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "บันทึกรายการจ่ายไม่สำเร็จ");
        return;
      }

      toast.success(
        payMarkOnly
          ? `ปิดยอด "${payingSub.name}" รอบเดือนนี้เรียบร้อยแล้ว`
          : `บันทึกจ่าย "${payingSub.name}" (${formatTHB(payAmount)}) เรียบร้อยแล้ว`
      );
      setPayingSub(null);
      dispatchFinanceUpdated();
      await Promise.all([fetchSubs(), fetchMeta()]);
    } finally {
      setPaying(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !amount || Number(amount) <= 0) {
      toast.error("กรุณากรอกชื่อรายการและจำนวนเงินที่ถูกต้อง");
      return;
    }

    setSaving(true);
    try {
      const url = editing
        ? `/api/subscriptions/${editing.id}`
        : "/api/subscriptions";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          amount,
          dueDay: Number(dueDay),
          categoryId: categoryId || null,
        }),
      });

      if (!res.ok) {
        toast.error("บันทึกรายการไม่สำเร็จ");
        return;
      }

      toast.success(editing ? "แก้ไขค่ารายเดือนแล้ว" : "เพิ่มค่ารายเดือนแล้ว");
      setDialogOpen(false);
      dispatchFinanceUpdated();
      fetchSubs();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(sub: SubscriptionRecord) {
    const res = await fetch(`/api/subscriptions/${sub.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !sub.isActive }),
    });
    if (res.ok) {
      dispatchFinanceUpdated();
      fetchSubs();
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/subscriptions/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("ลบรายการเรียบร้อยแล้ว");
      dispatchFinanceUpdated();
      fetchSubs();
    }
  }

  const selectedEditCategory = expenseCategories.find(
    (c) => c.id === categoryId
  );
  const selectedPayWallet = wallets.find((w) => w.id === payWalletId);
  const selectedPayCategory = expenseCategories.find(
    (c) => c.id === payCategoryId
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            ค่ารายเดือน (Subscriptions)
          </h1>
          <p className="text-sm text-muted-foreground">
            ติดตามวันตัดรอบและกดจ่ายเข้ารายจ่ายจริงได้ทันที • รอบ{" "}
            {formatThaiMonthYear(currentMonthYear)}
          </p>
        </div>
        <Button
          size="sm"
          className="gap-1.5 self-start sm:self-auto"
          onClick={openCreate}
        >
          <Plus className="size-4" />
          เพิ่มค่ารายเดือน
        </Button>
      </div>

      {/* Monthly Total Card */}
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>ยอดรวมค่ารายเดือนที่เปิดใช้งาน</CardDescription>
          <CardTitle className="text-3xl tabular-nums">
            {formatTHB(activeTotal)}
            <span className="text-sm font-normal text-muted-foreground ml-1.5">
              / เดือน
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border/60">
            <div>
              <div className="text-xs text-muted-foreground">
                จ่ายรอบนี้แล้ว ({paidCount} รายการ)
              </div>
              <div className="text-base font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatTHB(paidTotal)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">
                ค้างจ่ายรอบนี้ ({unpaidCount} รายการ)
              </div>
              <div className="text-base font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                {formatTHB(unpaidTotal)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            ยังไม่มีรายการค่ารายเดือน
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((sub) => {
            const { nextDateLabel, daysLeft } = getNextBillingInfo(sub.dueDay);
            const isPaidThisMonth = sub.lastPaidMonth === currentMonthYear;
            const isDueSoon = sub.isActive && !isPaidThisMonth && daysLeft <= 3;
            const subCategory = sub.categoryId
              ? expenseCategories.find((c) => c.id === sub.categoryId)
              : undefined;

            return (
              <Card key={sub.id} className={!sub.isActive ? "opacity-60" : ""}>
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={
                        subCategory
                          ? "size-10 rounded-xl flex items-center justify-center shrink-0"
                          : "size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"
                      }
                      style={
                        subCategory
                          ? {
                              backgroundColor: `${subCategory.color}20`,
                              color: subCategory.color,
                            }
                          : undefined
                      }
                    >
                      {subCategory ? (
                        <CategoryIcon
                          name={subCategory.icon}
                          className="size-5"
                        />
                      ) : (
                        <CalendarClock className="size-5 text-primary" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm truncate">
                          {sub.name}
                        </span>
                        {sub.isActive && isPaidThisMonth && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          >
                            <CheckCircle2 className="size-3" />
                            จ่ายเดือนนี้แล้ว
                          </Badge>
                        )}
                        {isDueSoon && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          >
                            <AlertCircle className="size-3" />
                            {daysLeft === 0
                              ? "ตัดรอบวันนี้"
                              : `อีก ${daysLeft} วัน`}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {subCategory ? `${subCategory.name} • ` : ""}ตัดรอบทุกวันที่{" "}
                        {sub.dueDay} • รอบถัดไป {nextDateLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 border-t sm:border-t-0 border-border/50 pt-2.5 sm:pt-0">
                    <span className="font-semibold text-sm tabular-nums">
                      {formatTHB(sub.amount)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {sub.isActive && !isPaidThisMonth && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs gap-1 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                          onClick={() => openPayDialog(sub)}
                        >
                          <Wallet className="size-3.5" />
                          จ่ายเดือนนี้
                        </Button>
                      )}
                      <Switch
                        checked={sub.isActive}
                        onCheckedChange={() => handleToggleActive(sub)}
                        aria-label="เปิด/ปิดรายการ"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label="แก้ไข"
                        onClick={() => openEdit(sub)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive hover:text-destructive"
                        aria-label="ลบ"
                        onClick={() => handleDelete(sub.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "แก้ไขค่ารายเดือน" : "เพิ่มค่ารายเดือน"}
            </DialogTitle>
            <DialogDescription>
              ระบุชื่อบริการ ยอดเงิน และวันที่ตัดรอบในแต่ละเดือน
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sub-name">ชื่อบริการ</Label>
              <Input
                id="sub-name"
                placeholder="เช่น ค่างวดรถ, Netflix, ค่าเน็ตบ้าน"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sub-amount">จำนวนเงิน (บาท)</Label>
                <Input
                  id="sub-amount"
                  type="number"
                  inputMode="decimal"
                  placeholder="10000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sub-day">วันที่ตัดรอบ (1–31)</Label>
                <Input
                  id="sub-day"
                  type="number"
                  min={1}
                  max={31}
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>หมวดหมู่รายจ่าย (ค่าเริ่มต้นตอนกดจ่าย)</Label>
              <Select
                value={categoryId}
                onValueChange={(v) => setCategoryId(v ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {selectedEditCategory ? (
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="size-4 rounded-full flex items-center justify-center text-white shrink-0"
                          style={{
                            backgroundColor: selectedEditCategory.color,
                          }}
                        >
                          <CategoryIcon
                            name={selectedEditCategory.icon}
                            className="size-2.5"
                          />
                        </span>
                        <span>{selectedEditCategory.name}</span>
                      </span>
                    ) : (
                      "เลือกหมวดหมู่"
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {expenseCategories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="size-4 rounded-full flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: c.color }}
                        >
                          <CategoryIcon name={c.icon} className="size-2.5" />
                        </span>
                        <span>{c.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              {editing ? "บันทึกการแก้ไข" : "เพิ่มรายการ"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Pay Subscription Dialog */}
      <Dialog
        open={Boolean(payingSub)}
        onOpenChange={(open) => {
          if (!open) setPayingSub(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ยืนยันการจ่ายค่ารายเดือน</DialogTitle>
            <DialogDescription>
              รอบ {formatThaiMonthYear(currentMonthYear)} • สามารถปรับยอดจริงเฉพาะรอบนี้ได้โดยไม่ทับยอดตั้งต้นของเดือนถัดไป
            </DialogDescription>
          </DialogHeader>
          {payingSub && (() => {
            const baseNum = Number(payingSub.amount);
            const actualNum = Number(payAmount);
            const diff =
              !Number.isNaN(actualNum) && actualNum > 0
                ? actualNum - baseNum
                : 0;

            return (
              <form onSubmit={handleConfirmPay} className="space-y-4">
                <div className="rounded-lg border border-border bg-muted/30 p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">
                      {payingSub.name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      ตัดรอบทุกวันที่ {payingSub.dueDay} • ยอดตั้งต้น{" "}
                      {formatTHB(payingSub.amount)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2.5">
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="pay-mark-only"
                      className="text-xs font-medium cursor-pointer"
                    >
                      จดลงรายจ่ายไปแล้ว (แค่ปิดยอดเดือนนี้)
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      ไม่สร้างรายจ่ายใหม่และไม่ตัดยอดบัญชีซ้ำ
                    </p>
                  </div>
                  <Switch
                    id="pay-mark-only"
                    checked={payMarkOnly}
                    onCheckedChange={setPayMarkOnly}
                  />
                </div>

                {payMarkOnly ? (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                    ระบบจะทำเครื่องหมายว่าจ่ายรอบ{" "}
                    <strong>{formatThaiMonthYear(currentMonthYear)}</strong> แล้ว
                    และคืนยอดกันงบต่อวันบน Dashboard ทันทีโดยไม่สร้างรายจ่ายซ้ำ
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="pay-amount">
                        ยอดที่จ่ายจริงรอบนี้ (บาท)
                      </Label>
                      <Input
                        id="pay-amount"
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                      />
                      {diff !== 0 && (
                        <p
                          className={
                            diff > 0
                              ? "text-[11px] text-amber-600 dark:text-amber-400"
                              : "text-[11px] text-emerald-600 dark:text-emerald-400"
                          }
                        >
                          {diff > 0 ? "+" : ""}
                          {formatTHB(diff)} จากยอดตั้งต้น (เดือนหน้ายังตั้งต้นที่{" "}
                          {formatTHB(payingSub.amount)} เหมือนเดิม)
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label>บัญชีที่ตัดเงิน</Label>
                      <Select
                        value={payWalletId}
                        onValueChange={(v) =>
                          setPayWalletId(v ?? NO_WALLET_VALUE)
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {selectedPayWallet ? (
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <WalletAvatar
                                  name={selectedPayWallet.name}
                                  color={selectedPayWallet.color}
                                  logoUrl={selectedPayWallet.logoUrl}
                                  size="sm"
                                />
                                <span className="truncate">
                                  {selectedPayWallet.name} (
                                  {formatTHB(selectedPayWallet.currentBalance, {
                                    decimals: 0,
                                  })}
                                  )
                                </span>
                              </span>
                            ) : (
                              "ไม่ระบุบัญชี"
                            )}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NO_WALLET_VALUE}>
                            ไม่ระบุบัญชี
                          </SelectItem>
                          {wallets.map((w) => (
                            <SelectItem key={w.id} value={w.id}>
                              <span className="inline-flex items-center gap-2">
                                <WalletAvatar
                                  name={w.name}
                                  color={w.color}
                                  logoUrl={w.logoUrl}
                                  size="sm"
                                />
                                <span>
                                  {w.name} (
                                  {formatTHB(w.currentBalance, { decimals: 0 })}
                                  )
                                </span>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label>หมวดหมู่รายจ่าย</Label>
                      <Select
                        value={payCategoryId}
                        onValueChange={(v) => setPayCategoryId(v ?? "")}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {selectedPayCategory ? (
                              <span className="inline-flex items-center gap-2">
                                <span
                                  className="size-4 rounded-full flex items-center justify-center text-white shrink-0"
                                  style={{
                                    backgroundColor: selectedPayCategory.color,
                                  }}
                                >
                                  <CategoryIcon
                                    name={selectedPayCategory.icon}
                                    className="size-2.5"
                                  />
                                </span>
                                <span>{selectedPayCategory.name}</span>
                              </span>
                            ) : (
                              "เลือกหมวดหมู่"
                            )}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {expenseCategories.map((c) => (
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
                      <Label htmlFor="pay-note">
                        หมายเหตุเพิ่มเติม (ไม่บังคับ)
                      </Label>
                      <Input
                        id="pay-note"
                        placeholder="เช่น รวมค่าน้ำ 50 บาท"
                        value={payNote}
                        onChange={(e) => setPayNote(e.target.value)}
                      />
                    </div>
                  </>
                )}

                <div className="flex gap-2 justify-end pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPayingSub(null)}
                    disabled={paying}
                  >
                    ยกเลิก
                  </Button>
                  <Button type="submit" disabled={paying}>
                    {paying
                      ? "กำลังบันทึก..."
                      : payMarkOnly
                        ? "ปิดยอดเดือนนี้"
                        : "ยืนยันการจ่าย"}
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
