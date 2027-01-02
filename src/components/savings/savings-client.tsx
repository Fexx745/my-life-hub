"use client";

import * as React from "react";
import {
  PiggyBank,
  Plus,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Percent,
  TrendingUp,
  HelpCircle,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import {
  formatThaiDate,
  formatThaiMonthYear,
  getCurrentMonthYear,
  getPreviousMonthYear,
} from "@/lib/date";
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
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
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
import { WalletAvatar } from "@/components/finance/bank-presets";
import { FINANCE_UPDATED_EVENT } from "@/components/finance/quick-add-drawer";
import type { WalletRecord } from "@/modules/finance/finance.types";
import type {
  SavingEntryRecord,
  SavingsSummary,
} from "@/modules/savings/savings.types";

function getNextMonthYear(monthYear: string): string {
  const [y, m] = monthYear.split("-").map(Number);
  if (m === 12) return `${y + 1}-01`;
  return `${y}-${String(m + 1).padStart(2, "0")}`;
}

function getTodayBangkokDateInput(): string {
  const now = new Date();
  const bangkok = new Date(
    now.toLocaleString("en-US", { timeZone: "Asia/Bangkok" })
  );
  const y = bangkok.getFullYear();
  const m = String(bangkok.getMonth() + 1).padStart(2, "0");
  const d = String(bangkok.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const savingsChartConfig: ChartConfig = {
  amount: { label: "เงินเก็บ", color: "#10b981" },
};

export function SavingsClient() {
  const { user } = useSession();
  const [monthYear, setMonthYear] = React.useState(() =>
    getCurrentMonthYear(user?.billingCycleDay ?? 1)
  );
  const [summary, setSummary] = React.useState<SavingsSummary | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SavingEntryRecord | null>(null);
  const [kind, setKind] = React.useState<"DEPOSIT" | "WITHDRAW">("DEPOSIT");
  const [title, setTitle] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [savedDate, setSavedDate] = React.useState(getTodayBangkokDateInput);
  const [note, setNote] = React.useState("");
  const [addAsIncome, setAddAsIncome] = React.useState(false);
  const [walletId, setWalletId] = React.useState("");
  const [wallets, setWallets] = React.useState<WalletRecord[]>([]);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/finance/meta")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { wallets: WalletRecord[] } | null) => {
        if (data?.wallets) {
          setWallets(data.wallets);
          if (data.wallets[0]) setWalletId(data.wallets[0].id);
        }
      });
  }, []);

  const fetchSavings = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/savings?monthYear=${monthYear}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as SavingsSummary;
        setSummary(data);
      }
    } finally {
      setLoading(false);
    }
  }, [monthYear]);

  React.useEffect(() => {
    fetchSavings();
  }, [fetchSavings]);

  React.useEffect(() => {
    const handler = () => fetchSavings();
    window.addEventListener(FINANCE_UPDATED_EVENT, handler);
    return () => window.removeEventListener(FINANCE_UPDATED_EVENT, handler);
  }, [fetchSavings]);

  function openCreate(nextKind: "DEPOSIT" | "WITHDRAW" = "DEPOSIT") {
    setEditing(null);
    setKind(nextKind);
    setTitle(nextKind === "WITHDRAW" ? "ถอนเงินเก็บออกมาใช้" : "ออมประจำเดือน");
    setAmount("");
    setSavedDate(getTodayBangkokDateInput());
    setNote("");
    setAddAsIncome(false);
    setDialogOpen(true);
  }

  function openEdit(entry: SavingEntryRecord) {
    const num = Number(entry.amount);
    setEditing(entry);
    setKind(num < 0 ? "WITHDRAW" : "DEPOSIT");
    setTitle(entry.title);
    setAmount(String(Math.abs(num)));
    setSavedDate(entry.savedDate.slice(0, 10));
    setNote(entry.note ?? "");
    setAddAsIncome(false);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !amount || Number(amount) <= 0) {
      toast.error("กรุณาระบุชื่อรายการและจำนวนเงินที่มากกว่า 0");
      return;
    }

    setSaving(true);
    try {
      const isoDate = `${savedDate}T12:00:00+07:00`;
      const payload = {
        monthYear,
        kind,
        title: title.trim(),
        amount,
        note: note.trim() || null,
        savedDate: new Date(isoDate).toISOString(),
        ...(!editing && kind === "WITHDRAW"
          ? { addAsIncome, walletId: walletId || null }
          : {}),
      };

      const url = editing ? `/api/savings/${editing.id}` : "/api/savings";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "บันทึกเงินเก็บไม่สำเร็จ");
        return;
      }

      toast.success(
        editing
          ? "แก้ไขรายการเงินเก็บแล้ว"
          : kind === "WITHDRAW"
            ? "บันทึกการถอนเงินเก็บเรียบร้อยแล้ว"
            : "บันทึกเงินเก็บเรียบร้อยแล้ว"
      );
      setDialogOpen(false);
      fetchSavings();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/savings/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("ลบรายการเงินเก็บแล้ว");
      fetchSavings();
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <PiggyBank className="size-6 text-emerald-600 dark:text-emerald-400" />
            เงินเก็บประจำเดือน
          </h1>
          <p className="text-sm text-muted-foreground">
            แยกบันทึกเงินออมและเงินลงทุนออกจากรายจ่าย เพื่อติดตามอัตราการออมทุกเดือน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="เดือนก่อนหน้า"
              onClick={() => setMonthYear(getPreviousMonthYear(monthYear))}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="px-2 text-sm font-medium min-w-28 text-center">
              {formatThaiMonthYear(monthYear)}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="เดือนถัดไป"
              onClick={() => setMonthYear(getNextMonthYear(monthYear))}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <Button size="sm" className="gap-1.5" onClick={() => openCreate("DEPOSIT")}>
            <Plus className="size-4" />
            ฝากเงินเก็บ
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 text-amber-600 dark:text-amber-400 border-amber-500/40 hover:bg-amber-500/10"
            onClick={() => openCreate("WITHDRAW")}
          >
            <ArrowUpRight className="size-4" />
            ถอนเงินเก็บ
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      {loading || !summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardDescription>เงินเก็บเดือนนี้</CardDescription>
                <PiggyBank className="size-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatTHB(summary.monthSaved)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {summary.entries.length} รายการในเดือนนี้
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardDescription>อัตราการออม (% ของรายรับ)</CardDescription>
                <Percent className="size-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">
                  {summary.savingRatePercent}%
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  จากรายรับเดือนนี้ {formatTHB(summary.monthIncome, { decimals: 0 })}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardDescription>เงินเก็บสะสมทั้งหมด</CardDescription>
                <TrendingUp className="size-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">
                  {formatTHB(summary.totalCumulativeSaved)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  ยอดรวมสะสมจากบันทึกทุกเดือน
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Dedicated Savings Wallets Card */}
          <Card className="border-emerald-500/25 bg-emerald-500/[0.03]">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <PiggyBank className="size-4 text-emerald-500" />
                  บัญชีเงินเก็บของคุณ
                </CardTitle>
                <CardDescription>
                  {summary.savingsWallets && summary.savingsWallets.length > 0 ? (
                    <>
                      ยอดจริงในบัญชีเงินเก็บทั้งหมด{" "}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {formatTHB(summary.totalSavingsWalletBalance)}
                      </strong>{" "}
                      ({summary.savingsWallets.length} บัญชี)
                    </>
                  ) : (
                    "ตั้งบัญชีธนาคารเป็นบัญชีเงินเก็บ เพื่อให้โอนเข้า/ออกแล้วบันทึกให้อัตโนมัติ"
                  )}
                </CardDescription>
              </div>
              <a
                href="/settings/wallets"
                className="text-xs text-primary hover:underline shrink-0"
              >
                ตั้งค่าบัญชี
              </a>
            </CardHeader>
            {summary.savingsWallets && summary.savingsWallets.length > 0 && (
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {summary.savingsWallets.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2.5 rounded-lg border border-emerald-500/25 bg-background/80 p-2.5"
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
                      <span className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                        {formatTHB(w.currentBalance)}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            )}
          </Card>

          {/* 6-Month Bar Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                สถิติเงินเก็บย้อนหลัง 6 เดือน
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ChartContainer
                config={savingsChartConfig}
                className="h-[220px] w-full"
              >
                <BarChart data={summary.sixMonthHistory}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={6}
                  />
                  <YAxis tickLine={false} axisLine={false} width={48} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="amount"
                    fill="var(--color-amount)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* Entries List */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                รายการเงินเก็บ — {formatThaiMonthYear(monthYear)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {summary.entries.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  ยังไม่มีรายการเงินเก็บในเดือนนี้ ลองกดปุ่ม &ldquo;บันทึกเงินเก็บ&rdquo; ด้านบนได้เลย
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {summary.entries.map((entry) => {
                    const isWithdraw = Number(entry.amount) < 0;
                    return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-sm truncate">
                            {entry.title}
                          </span>
                          <Badge
                            variant={isWithdraw ? "destructive" : "secondary"}
                            className="text-[10px]"
                          >
                            {isWithdraw ? "ถอนออก" : "ฝากเก็บ"}
                          </Badge>
                          {entry.transactionId && (
                            <Badge
                              variant="outline"
                              className="text-[10px] text-muted-foreground"
                            >
                              จากการโอน
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatThaiDate(entry.savedDate)}
                          {entry.note ? ` • ${entry.note}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={cn(
                            "font-semibold text-sm tabular-nums mr-1",
                            isWithdraw
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-emerald-600 dark:text-emerald-400"
                          )}
                        >
                          {formatTHB(entry.amount, { showSign: true })}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          aria-label="แก้ไข"
                          onClick={() => openEdit(entry)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive hover:text-destructive"
                          aria-label="ลบ"
                          onClick={() => handleDelete(entry.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Usage Guide */}
      <Card className="bg-muted/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <HelpCircle className="size-4 text-primary" />
            วิธีใช้งานแนะนำ
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground space-y-1.5 leading-relaxed">
          <p>
            1. <strong>เมื่อเงินเดือนออก</strong>: กดปุ่ม <strong>+</strong> เพื่อจดเป็น{" "}
            <strong>รายรับ (หมวดเงินเดือน)</strong> ตามปกติ
          </p>
          <p>
            2. <strong>เมื่อแบ่งเงินเก็บ</strong>: เข้าหน้านี้แล้วกด{" "}
            <strong>บันทึกเงินเก็บ</strong> (เช่น ออมประจำเดือน, เงินสำรองฉุกเฉิน, DCA กองทุน)
          </p>
          <p>
            3. <strong>กรณีต้องถอนเงินเก็บออกมาใช้</strong>: กดปุ่ม{" "}
            <strong>ถอนเงินเก็บ</strong> — ระบบจะหักออกจากยอดเงินเก็บสะสมและคืนวงเงินใช้จ่ายรายวันให้อัตโนมัติ (หากดึงเงินเก็บเก่าจากเดือนก่อนๆ มาใช้ สามารถติ๊กเพิ่มเข้าเป็นรายรับเดือนนี้ได้ด้วย)
          </p>
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing
                ? "แก้ไขรายการเงินเก็บ"
                : kind === "WITHDRAW"
                  ? "ถอนเงินเก็บออกมาใช้"
                  : "ฝากเงินเก็บ"}
            </DialogTitle>
            <DialogDescription>
              สำหรับเดือน {formatThaiMonthYear(monthYear)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setKind("DEPOSIT");
                  if (!editing && title === "ถอนเงินเก็บออกมาใช้") {
                    setTitle("ออมประจำเดือน");
                  }
                }}
                className={cn(
                  "py-1.5 text-sm font-medium rounded-md transition-colors",
                  kind === "DEPOSIT"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground"
                )}
              >
                ฝากเก็บ (+)
              </button>
              <button
                type="button"
                onClick={() => {
                  setKind("WITHDRAW");
                  if (!editing && title === "ออมประจำเดือน") {
                    setTitle("ถอนเงินเก็บออกมาใช้");
                  }
                }}
                className={cn(
                  "py-1.5 text-sm font-medium rounded-md transition-colors",
                  kind === "WITHDRAW"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground"
                )}
              >
                ถอนออกมาใช้ (-)
              </button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sav-title">ชื่อรายการ</Label>
              <Input
                id="sav-title"
                placeholder={
                  kind === "WITHDRAW"
                    ? "เช่น ถอนเงินเก็บมาจ่ายค่าซ่อมรถ"
                    : "เช่น ออมประจำเดือน, กองทุนฉุกเฉิน, DCA"
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sav-amount">จำนวนเงิน (บาท)</Label>
                <Input
                  id="sav-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  placeholder="5000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sav-date">วันที่บันทึก</Label>
                <Input
                  id="sav-date"
                  type="date"
                  value={savedDate}
                  onChange={(e) => setSavedDate(e.target.value)}
                />
              </div>
            </div>

            {!editing && kind === "WITHDRAW" && (
              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2.5">
                <label className="flex items-start gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addAsIncome}
                    onChange={(e) => setAddAsIncome(e.target.checked)}
                    className="size-4 mt-0.5 rounded border-input accent-primary"
                  />
                  <span>
                    <strong className="text-foreground">
                      เพิ่มเป็นรายรับในเดือนนี้ด้วย
                    </strong>
                    <span className="block text-muted-foreground mt-0.5">
                      ติ๊กข้อนี้เฉพาะกรณีดึงเงินเก็บสะสมจาก <strong>เดือนเก่าๆ</strong> ออกมาใช้ในเดือนนี้ (ถ้าถอนเงินที่เพิ่งเก็บในเดือนนี้ไม่ต้องติ๊ก)
                    </span>
                  </span>
                </label>

                {addAsIncome && wallets.length > 0 && (
                  <div className="space-y-1">
                    <Label htmlFor="sav-wallet" className="text-xs">
                      โอนเข้ากระเป๋าเงิน
                    </Label>
                    <select
                      id="sav-wallet"
                      className="flex h-8 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                      value={walletId}
                      onChange={(e) => setWalletId(e.target.value)}
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="sav-note">หมายเหตุ (ไม่บังคับ)</Label>
              <Textarea
                id="sav-note"
                rows={2}
                placeholder={
                  kind === "WITHDRAW"
                    ? "เช่น โอนกลับเข้าบัญชีใช้จ่าย"
                    : "เช่น โอนเข้าบัญชีออมทรัพย์ดอกเบี้ยสูง"
                }
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              {editing
                ? "บันทึกการแก้ไข"
                : kind === "WITHDRAW"
                  ? "ยืนยันการถอนเงินเก็บ"
                  : "บันทึกเงินเก็บ"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
