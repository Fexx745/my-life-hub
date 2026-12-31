"use client";

import * as React from "react";
import { Plus, CalendarClock, Trash2, Pencil, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { formatThaiDate, nowBangkok } from "@/lib/date";
import { formatTHB, sumMoney } from "@/lib/money";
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
import type { SubscriptionRecord } from "@/modules/finance/finance.types";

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
  const [items, setItems] = React.useState<SubscriptionRecord[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SubscriptionRecord | null>(null);
  const [name, setName] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [dueDay, setDueDay] = React.useState("1");
  const [saving, setSaving] = React.useState(false);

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

  React.useEffect(() => {
    fetchSubs();
  }, [fetchSubs]);

  const activeTotal = React.useMemo(() => {
    return sumMoney(items.filter((i) => i.isActive).map((i) => i.amount));
  }, [items]);

  function openCreate() {
    setEditing(null);
    setName("");
    setAmount("");
    setDueDay("1");
    setDialogOpen(true);
  }

  function openEdit(sub: SubscriptionRecord) {
    setEditing(sub);
    setName(sub.name);
    setAmount(String(Number(sub.amount)));
    setDueDay(String(sub.dueDay));
    setDialogOpen(true);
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
        }),
      });

      if (!res.ok) {
        toast.error("บันทึกรายการไม่สำเร็จ");
        return;
      }

      toast.success(editing ? "แก้ไขค่ารายเดือนแล้ว" : "เพิ่มค่ารายเดือนแล้ว");
      setDialogOpen(false);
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
      fetchSubs();
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/subscriptions/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("ลบรายการเรียบร้อยแล้ว");
      fetchSubs();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">ค่ารายเดือน (Subscriptions)</h1>
          <p className="text-sm text-muted-foreground">
            ติดตามวันตัดรอบและยอดรวมค่าบริการรายเดือนทั้งหมด
          </p>
        </div>
        <Button size="sm" className="gap-1.5 self-start sm:self-auto" onClick={openCreate}>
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
            const isDueSoon = sub.isActive && daysLeft <= 3;

            return (
              <Card key={sub.id} className={!sub.isActive ? "opacity-60" : ""}>
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <CalendarClock className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm truncate">
                          {sub.name}
                        </span>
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
                        ตัดรอบทุกวันที่ {sub.dueDay} • รอบถัดไป {nextDateLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-semibold text-sm tabular-nums">
                      {formatTHB(sub.amount)}
                    </span>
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
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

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
                placeholder="เช่น Netflix, Spotify, ค่าเน็ตบ้าน"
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
                  placeholder="419"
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
            <Button type="submit" className="w-full" disabled={saving}>
              {editing ? "บันทึกการแก้ไข" : "เพิ่มรายการ"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
