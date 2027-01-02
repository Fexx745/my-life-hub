"use client";

import * as React from "react";
import Decimal from "decimal.js";
import {
  Search,
  Pencil,
  Trash2,
  Plus,
  ChevronLeft,
  ChevronRight,
  Download,
  CalendarDays,
  CheckSquare,
  Clock,
  Square,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatThaiDate,
  formatThaiDateTime,
  formatThaiMonthYear,
  getCurrentMonthYear,
  getPreviousMonthYear,
} from "@/lib/date";
import { formatTHB } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { CategoryIcon } from "@/components/finance/category-icon";
import {
  FINANCE_UPDATED_EVENT,
  QuickAddDrawer,
} from "@/components/finance/quick-add-drawer";
import type {
  CategoryRecord,
  TransactionWithMeta,
  WalletRecord,
} from "@/modules/finance/finance.types";

function getNextMonthYear(monthYear: string): string {
  const [y, m] = monthYear.split("-").map(Number);
  if (m === 12) return `${y + 1}-01`;
  return `${y}-${String(m + 1).padStart(2, "0")}`;
}

export function TransactionsClient() {
  const { user } = useSession();
  const [monthYear, setMonthYear] = React.useState(() =>
    getCurrentMonthYear(user?.billingCycleDay ?? 1)
  );
  const [typeFilter, setTypeFilter] = React.useState<string>("");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("");
  const [searchQuery, setSearchQuery] = React.useState<string>("");

  const [categories, setCategories] = React.useState<CategoryRecord[]>([]);
  const [wallets, setWallets] = React.useState<WalletRecord[]>([]);
  const [transactions, setTransactions] = React.useState<TransactionWithMeta[]>(
    []
  );
  const [loading, setLoading] = React.useState(true);

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<TransactionWithMeta | null>(
    null
  );

  // Reimburse / Split-bill dialog state
  const [reimburseTx, setReimburseTx] =
    React.useState<TransactionWithMeta | null>(null);
  const [reimburseMode, setReimburseMode] = React.useState<
    "reduce_expense" | "add_income"
  >("reduce_expense");
  const [reimburseAmount, setReimburseAmount] = React.useState("");
  const [reimburseCategoryId, setReimburseCategoryId] = React.useState("");
  const [reimburseWalletId, setReimburseWalletId] = React.useState("");
  const [reimburseNote, setReimburseNote] = React.useState("");
  const [customSplitPeople, setCustomSplitPeople] = React.useState("");
  const [submittingReimburse, setSubmittingReimburse] = React.useState(false);

  const incomeCategories = React.useMemo(
    () => categories.filter((c) => c.type === "INCOME"),
    [categories]
  );

  function openReimburseDialog(tx: TransactionWithMeta) {
    const half = new Decimal(tx.amount).div(2).toDecimalPlaces(2).toFixed(2);
    const defaultIncCat =
      incomeCategories.find(
        (c) => c.name.includes("คืน") || c.name.includes("โอน")
      ) ??
      incomeCategories.find((c) => c.name.includes("อื่นๆ")) ??
      incomeCategories[0];
    setReimburseTx(tx);
    setReimburseMode("reduce_expense");
    setReimburseAmount(half.replace(/\.00$/, ""));
    setReimburseCategoryId(defaultIncCat?.id ?? "");
    setReimburseWalletId(tx.walletId ?? wallets[0]?.id ?? "");
    setReimburseNote("");
    setCustomSplitPeople("2");
  }

  function applySplitPreset(people: number) {
    if (!reimburseTx || !Number.isFinite(people) || people < 2) return;
    setCustomSplitPeople(String(people));
    // Friend(s) pay back (people - 1) / people of the total bill
    const friendShare = new Decimal(reimburseTx.amount)
      .times(people - 1)
      .div(people)
      .toDecimalPlaces(2);
    setReimburseAmount(friendShare.toFixed(2).replace(/\.00$/, ""));
  }

  async function handleSubmitReimburse(e: React.FormEvent) {
    e.preventDefault();
    if (!reimburseTx) return;
    if (!reimburseAmount || Number(reimburseAmount) <= 0) {
      toast.error("กรุณาระบุยอดที่เพื่อนโอนคืนที่มากกว่า 0");
      return;
    }

    setSubmittingReimburse(true);
    try {
      const res = await fetch(
        `/api/finance/transactions/${reimburseTx.id}/reimburse`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: reimburseMode,
            amount: reimburseAmount,
            categoryId:
              reimburseMode === "add_income"
                ? reimburseCategoryId || undefined
                : undefined,
            walletId:
              reimburseMode === "add_income"
                ? reimburseWalletId || null
                : undefined,
            note: reimburseNote.trim() || undefined,
          }),
        }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "บันทึกยอดโอนคืนไม่สำเร็จ");
        return;
      }
      toast.success(
        reimburseMode === "reduce_expense"
          ? "หักยอดโอนคืนจากบิลนี้เรียบร้อยแล้ว"
          : "บันทึกรายรับจากเพื่อนโอนคืนเรียบร้อยแล้ว"
      );
      setReimburseTx(null);
      fetchTransactions();
    } finally {
      setSubmittingReimburse(false);
    }
  }

  // Bulk select & date update state
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [bulkDate, setBulkDate] = React.useState("");
  const [updatingBulk, setUpdatingBulk] = React.useState(false);

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleSelectDay(items: TransactionWithMeta[]) {
    const dayIds = items.map((i) => i.id);
    const allSelected = dayIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !dayIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...dayIds])));
    }
  }

  async function handleBulkDateUpdate() {
    if (selectedIds.length === 0 || !bulkDate) {
      toast.error("กรุณาเลือกรายการและระบุวันที่ใหม่");
      return;
    }
    setUpdatingBulk(true);
    try {
      const isoDate = new Date(`${bulkDate}T12:00:00+07:00`).toISOString();
      const res = await fetch("/api/finance/transactions/bulk-date", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: selectedIds,
          transactionDate: isoDate,
        }),
      });
      const data = (await res.json()) as {
        updatedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "อัปเดตวันที่ไม่สำเร็จ");
        return;
      }
      toast.success(
        `อัปเดตวันที่เรียบร้อยแล้ว (${data.updatedCount ?? selectedIds.length} รายการ)`
      );
      setSelectedIds([]);
      setBulkDate("");
      fetchTransactions();
    } finally {
      setUpdatingBulk(false);
    }
  }

  const fetchTransactions = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ monthYear });
      if (typeFilter) params.set("type", typeFilter);
      if (categoryFilter) params.set("categoryId", categoryFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const res = await fetch(`/api/finance/transactions?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          transactions: TransactionWithMeta[];
        };
        setTransactions(data.transactions);
      }
    } finally {
      setLoading(false);
    }
  }, [monthYear, typeFilter, categoryFilter, searchQuery]);

  React.useEffect(() => {
    fetch("/api/finance/meta")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: { categories: CategoryRecord[]; wallets: WalletRecord[] } | null
        ) => {
          if (data) {
            setCategories(data.categories);
            setWallets(data.wallets ?? []);
          }
        }
      );
  }, []);

  React.useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  React.useEffect(() => {
    const handler = () => fetchTransactions();
    window.addEventListener(FINANCE_UPDATED_EVENT, handler);
    return () => window.removeEventListener(FINANCE_UPDATED_EVENT, handler);
  }, [fetchTransactions]);

  async function handleDelete(id: string) {
    const res = await fetch(`/api/finance/transactions/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("ลบรายการไม่สำเร็จ");
      return;
    }
    toast.success("ลบรายการเรียบร้อยแล้ว");
    fetchTransactions();
  }

  // Group transactions by Thai date
  const grouped = React.useMemo(() => {
    const map = new Map<string, TransactionWithMeta[]>();
    for (const tx of transactions) {
      const key = formatThaiDate(tx.transactionDate);
      const list = map.get(key) ?? [];
      list.push(tx);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [transactions]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">รายการรายรับ-รายจ่าย</h1>
          <p className="text-sm text-muted-foreground">
            รอบบิลเริ่มต้นวันที่ {user?.billingCycleDay ?? 1} ของทุกเดือน
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => {
              window.location.href = `/api/finance/export?monthYear=${monthYear}`;
            }}
          >
            <Download className="size-4" />
            Export CSV
          </Button>
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => {
              setEditingTx(null);
              setDrawerOpen(true);
            }}
          >
            <Plus className="size-4" />
            เพิ่มรายการ
          </Button>
        </div>
      </div>

      {/* Month & Filters */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              size="icon"
              aria-label="เดือนก่อนหน้า"
              onClick={() => setMonthYear(getPreviousMonthYear(monthYear))}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <div className="font-semibold text-base">
              {formatThaiMonthYear(monthYear)}
            </div>
            <Button
              variant="outline"
              size="icon"
              aria-label="เดือนถัดไป"
              onClick={() => setMonthYear(getNextMonthYear(monthYear))}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative">
              <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="ค้นหาหมายเหตุหรือหมวดหมู่..."
                className="pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <Select
              value={typeFilter || "ALL"}
              onValueChange={(val) =>
                setTypeFilter(!val || val === "ALL" ? "" : val)
              }
            >
              <SelectTrigger aria-label="กรองตามประเภท" className="w-full h-9">
                <SelectValue>
                  {typeFilter === "EXPENSE"
                    ? "รายจ่าย"
                    : typeFilter === "INCOME"
                      ? "รายรับ"
                      : typeFilter === "TRANSFER"
                        ? "โอนย้าย"
                        : "ทุกประเภท"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">ทุกประเภท</SelectItem>
                <SelectItem value="EXPENSE">รายจ่าย</SelectItem>
                <SelectItem value="INCOME">รายรับ</SelectItem>
                <SelectItem value="TRANSFER">โอนย้าย</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={categoryFilter || "ALL"}
              onValueChange={(val) =>
                setCategoryFilter(!val || val === "ALL" ? "" : val)
              }
            >
              <SelectTrigger aria-label="กรองตามหมวดหมู่" className="w-full h-9">
                <SelectValue>
                  {categoryFilter
                    ? (categories.find((c) => c.id === categoryFilter)?.name ??
                      "ทุกหมวดหมู่")
                    : "ทุกหมวดหมู่"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">ทุกหมวดหมู่</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Bulk Date Update Bar */}
      {selectedIds.length > 0 && (
        <Card className="border-primary/40 bg-primary/5 sticky top-16 md:top-4 z-20 shadow-sm">
          <CardContent className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <CalendarDays className="size-4 text-primary" />
              <span>เลือกแล้ว {selectedIds.length} รายการ</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                aria-label="วันที่ใหม่"
                className="h-8 w-auto bg-background text-sm"
                value={bulkDate}
                onChange={(e) => setBulkDate(e.target.value)}
              />
              <Button
                size="sm"
                className="h-8"
                disabled={updatingBulk || !bulkDate}
                onClick={handleBulkDateUpdate}
              >
                อัปเดตวันที่ทั้งหมด
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-8 gap-1"
                onClick={() => setSelectedIds([])}
              >
                <X className="size-3.5" />
                ยกเลิก
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Transactions List */}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : grouped.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            ไม่พบรายการในรอบบิลนี้ ลองกดปุ่ม &ldquo;เพิ่มรายการ&rdquo; เพื่อเริ่มจดได้เลย
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {grouped.map(([dateLabel, items]) => {
            const allDaySelected = items.every((i) =>
              selectedIds.includes(i.id)
            );
            return (
            <div key={dateLabel} className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <div className="text-xs font-medium text-muted-foreground">
                  {dateLabel} ({items.length} รายการ)
                </div>
                <button
                  type="button"
                  onClick={() => toggleSelectDay(items)}
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  {allDaySelected ? (
                    <CheckSquare className="size-3.5" />
                  ) : (
                    <Square className="size-3.5" />
                  )}
                  {allDaySelected ? "ยกเลิกทั้งวัน" : "เลือกทั้งวัน"}
                </button>
              </div>
              <Card>
                <CardContent className="p-0 divide-y divide-border">
                  {items.map((tx) => {
                    const isSelected = selectedIds.includes(tx.id);
                    return (
                    <div
                      key={tx.id}
                      className={cn(
                        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 p-3.5 hover:bg-muted/30 transition-colors",
                        isSelected && "bg-primary/5"
                      )}
                    >
                      <div className="flex items-start sm:items-center justify-between gap-3 flex-1 min-w-0">
                        <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(tx.id)}
                            aria-label={`เลือกรายการ ${tx.categoryName}`}
                            className="size-4 mt-1 sm:mt-0 rounded border-input accent-primary cursor-pointer shrink-0"
                          />
                          <div
                            className="size-9 sm:size-10 rounded-full flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: tx.categoryColor }}
                          >
                            <CategoryIcon name={tx.categoryIcon} className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-medium text-sm break-words leading-snug">
                                {tx.categoryName}
                              </span>
                              {tx.walletName && (
                                <Badge variant="outline" className="text-[10px] hidden sm:inline-flex">
                                  {tx.type === "TRANSFER" && tx.toWalletName
                                    ? `${tx.walletName} → ${tx.toWalletName}`
                                    : tx.walletName}
                                </Badge>
                              )}
                            </div>
                            {tx.note && (
                              <p className="text-xs text-muted-foreground break-words mt-0.5 leading-snug">
                                {tx.note}
                              </p>
                            )}
                            <p className="text-[11px] text-muted-foreground/80 mt-1 flex items-center gap-1">
                              <Clock className="size-3 shrink-0" />
                              <span>บันทึกเมื่อ {formatThaiDateTime(tx.createdAt)}</span>
                            </p>
                          </div>
                        </div>

                        <span
                          className={cn(
                            "text-sm font-semibold tabular-nums shrink-0 sm:hidden",
                            tx.type === "INCOME"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : tx.type === "EXPENSE"
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-muted-foreground"
                          )}
                        >
                          {tx.type === "INCOME"
                            ? `+${formatTHB(tx.amount)}`
                            : tx.type === "EXPENSE"
                              ? `-${formatTHB(tx.amount)}`
                              : formatTHB(tx.amount)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 pl-6 sm:pl-0 shrink-0">
                        <div className="sm:hidden">
                          {tx.walletName && (
                            <Badge variant="outline" className="text-[10px]">
                              {tx.type === "TRANSFER" && tx.toWalletName
                                ? `${tx.walletName} → ${tx.toWalletName}`
                                : tx.walletName}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "text-sm font-semibold tabular-nums hidden sm:inline mr-1",
                              tx.type === "INCOME"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : tx.type === "EXPENSE"
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-muted-foreground"
                            )}
                          >
                            {tx.type === "INCOME"
                              ? `+${formatTHB(tx.amount)}`
                              : tx.type === "EXPENSE"
                                ? `-${formatTHB(tx.amount)}`
                                : formatTHB(tx.amount)}
                          </span>
                          {tx.type === "EXPENSE" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-primary"
                              aria-label="เพื่อนโอนคืน / หารบิล"
                              title="เพื่อนโอนคืน / หารบิล"
                              onClick={() => openReimburseDialog(tx)}
                            >
                              <Users className="size-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            aria-label="แก้ไข"
                            onClick={() => {
                              setEditingTx(tx);
                              setDrawerOpen(true);
                            }}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-destructive hover:text-destructive"
                            aria-label="ลบ"
                            onClick={() => handleDelete(tx.id)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </CardContent>
              </Card>
            </div>
            );
          })}
        </div>
      )}

      <QuickAddDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editingTransaction={editingTx}
        onSaved={fetchTransactions}
      />

      {/* Reimburse / Split-bill Dialog */}
      <Dialog
        open={reimburseTx !== null}
        onOpenChange={(open) => {
          if (!open) setReimburseTx(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เพื่อนโอนคืน / หารบิล</DialogTitle>
            <DialogDescription>
              บิลเดิม: <strong>{reimburseTx?.note || reimburseTx?.categoryName}</strong>{" "}
              ({reimburseTx ? formatTHB(reimburseTx.amount) : ""})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitReimburse} className="space-y-4">
            {/* Quick split presets + custom people count */}
            <div className="space-y-1.5">
              <Label className="text-xs">คำนวณด่วน (เราจ่ายไปก่อนทั้งบิล)</Label>
              <div className="grid grid-cols-4 gap-1.5">
                {[2, 3, 4].map((n) => (
                  <Button
                    key={n}
                    type="button"
                    variant={customSplitPeople === String(n) ? "secondary" : "outline"}
                    size="sm"
                    className="text-xs"
                    onClick={() => applySplitPreset(n)}
                  >
                    หาร {n}
                  </Button>
                ))}
                <Input
                  type="number"
                  inputMode="numeric"
                  min={2}
                  max={99}
                  aria-label="ระบุจำนวนคนหาร"
                  placeholder="กี่คน?"
                  className="h-8 text-xs text-center px-2"
                  value={customSplitPeople}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setCustomSplitPeople(raw);
                    const n = parseInt(raw, 10);
                    if (!Number.isNaN(n) && n >= 2 && reimburseTx) {
                      const friendShare = new Decimal(reimburseTx.amount)
                        .times(n - 1)
                        .div(n)
                        .toDecimalPlaces(2);
                      setReimburseAmount(
                        friendShare.toFixed(2).replace(/\.00$/, "")
                      );
                    }
                  }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reimb-amount">ยอดที่เพื่อนโอนคืน (บาท)</Label>
              <Input
                id="reimb-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                placeholder="250"
                value={reimburseAmount}
                onChange={(e) => setReimburseAmount(e.target.value)}
              />
            </div>

            {/* Mode selector */}
            <div className="space-y-2">
              <Label className="text-xs">วิธีลงบัญชี</Label>
              <div className="space-y-2">
                <label
                  className={cn(
                    "flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer text-xs transition-colors",
                    reimburseMode === "reduce_expense"
                      ? "border-primary bg-primary/5"
                      : "border-border"
                  )}
                >
                  <input
                    type="radio"
                    name="reimburseMode"
                    checked={reimburseMode === "reduce_expense"}
                    onChange={() => setReimburseMode("reduce_expense")}
                    className="mt-0.5 accent-primary"
                  />
                  <div>
                    <div className="font-semibold text-foreground">
                      หักลดยอดบิลนี้เหลือยอดที่เราจ่ายจริง (แนะนำ)
                    </div>
                    <div className="text-muted-foreground mt-0.5">
                      {reimburseTx &&
                      reimburseAmount &&
                      Number(reimburseAmount) > 0 &&
                      Number(reimburseAmount) < Number(reimburseTx.amount)
                        ? `ปรับบิลนี้จาก ${formatTHB(reimburseTx.amount)} → ${formatTHB(
                            new Decimal(reimburseTx.amount).minus(reimburseAmount)
                          )} (กราฟรายจ่ายตรงความจริง)`
                        : "ลดยอดรายจ่ายของบิลนี้ลง เพื่อให้กราฟและงบประมาณตรงตามที่เราจ่ายจริง"}
                    </div>
                  </div>
                </label>

                <label
                  className={cn(
                    "flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer text-xs transition-colors",
                    reimburseMode === "add_income"
                      ? "border-primary bg-primary/5"
                      : "border-border"
                  )}
                >
                  <input
                    type="radio"
                    name="reimburseMode"
                    checked={reimburseMode === "add_income"}
                    onChange={() => setReimburseMode("add_income")}
                    className="mt-0.5 accent-primary"
                  />
                  <div>
                    <div className="font-semibold text-foreground">
                      บันทึกเป็นรายรับ (+{reimburseAmount || "0"} บาท) เข้ากระเป๋าเงิน
                    </div>
                    <div className="text-muted-foreground mt-0.5">
                      คงบิลรายจ่ายเดิมไว้ แล้วเพิ่มรายการรายรับใหม่ให้ตรงตาม Statement ธนาคาร
                    </div>
                  </div>
                </label>
              </div>
            </div>

            {reimburseMode === "add_income" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {incomeCategories.length > 0 && (
                  <div className="space-y-1.5">
                    <Label>หมวดหมู่รายรับ</Label>
                    <Select
                      value={reimburseCategoryId}
                      onValueChange={(val) =>
                        setReimburseCategoryId(val ?? "")
                      }
                    >
                      <SelectTrigger className="w-full h-9">
                        <SelectValue>
                          {incomeCategories.find(
                            (c) => c.id === reimburseCategoryId
                          )?.name ?? "เลือกหมวดหมู่"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {incomeCategories.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {wallets.length > 0 && (
                  <div className="space-y-1.5">
                    <Label>รับเงินคืนเข้ากระเป๋า</Label>
                    <Select
                      value={reimburseWalletId}
                      onValueChange={(val) => setReimburseWalletId(val ?? "")}
                    >
                      <SelectTrigger className="w-full h-9">
                        <SelectValue>
                          {wallets.find((w) => w.id === reimburseWalletId)
                            ?.name ?? "เลือกกระเป๋า"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {wallets.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            {w.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="reimb-note">หมายเหตุเพิ่มเติม (ไม่บังคับ)</Label>
              <Input
                id="reimb-note"
                placeholder="เช่น เพื่อนมิ้นท์โอนคืนแล้ว"
                value={reimburseNote}
                onChange={(e) => setReimburseNote(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={submittingReimburse}
            >
              ยืนยันบันทึกยอดโอนคืน
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
