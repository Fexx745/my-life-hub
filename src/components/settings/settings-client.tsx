"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Save,
  RotateCcw,
  FlaskConical,
  ShieldCheck,
  Users,
  KeyRound,
  Bell,
  LayoutGrid,
  Send,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/providers/session-provider";
import { APP_COMMIT, APP_VERSION } from "@/lib/app-version";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CategoriesManager } from "@/components/settings/categories-manager";
import { WalletsManager } from "@/components/settings/wallets-manager";
import type { UserRecord } from "@/modules/auth/auth.types";

const MODULE_OPTIONS = [
  {
    key: "finance",
    label: "การเงิน (ภาพรวม & รายการ)",
    desc: "แสดงหน้าภาพรวมการเงินและรายการรายรับ-รายจ่าย",
  },
  {
    key: "savings",
    label: "เงินเก็บประจำเดือน (Savings)",
    desc: "แสดงหน้าบันทึกเงินเก็บ อัตราการออม และกราฟสะสม 6 เดือน",
  },
  {
    key: "notes",
    label: "โน้ตส่วนตัว",
    desc: "แสดงหน้าจดโน้ตและคลังเก็บโน้ต",
  },
  {
    key: "subscriptions",
    label: "ค่ารายเดือน (Subscriptions)",
    desc: "แสดงหน้าติดตามค่าบริการรายเดือนและวันตัดรอบ",
  },
] as const;

export function SettingsClient() {
  const router = useRouter();
  const { user, isMockMode, setUser, refreshSession } = useSession();

  const [displayName, setDisplayName] = React.useState(user?.displayName ?? "");
  const [billingCycleDay, setBillingCycleDay] = React.useState(
    String(user?.billingCycleDay ?? 1)
  );
  const [enabledModules, setEnabledModules] = React.useState<string[]>(
    user?.enabledModules ?? ["finance", "notes", "subscriptions"]
  );
  const [notifyWeekly, setNotifyWeekly] = React.useState(
    user?.notifyWeekly ?? true
  );
  const [notifyMonthly, setNotifyMonthly] = React.useState(
    user?.notifyMonthly ?? true
  );
  const [notifyBudgetAlert, setNotifyBudgetAlert] = React.useState(
    user?.notifyBudgetAlert ?? true
  );
  const [notifyDailyReminder, setNotifyDailyReminder] = React.useState(
    user?.notifyDailyReminder ?? false
  );
  const [saving, setSaving] = React.useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [changingPwd, setChangingPwd] = React.useState(false);
  const [testingLine, setTestingLine] = React.useState(false);

  async function handleTestLineNotify() {
    setTestingLine(true);
    try {
      const res = await fetch("/api/settings/test-line-notify", {
        method: "POST",
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "ส่งแจ้งเตือนทดสอบไม่สำเร็จ");
        return;
      }
      toast.success(
        isMockMode
          ? "ส่งเข้า LINE Mock แล้ว (ดูได้ที่หน้า LINE Mock)"
          : data.message ?? "ส่งข้อความทดสอบไปยัง LINE เรียบร้อยแล้ว"
      );
    } catch {
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setTestingLine(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("ยืนยันรหัสผ่านใหม่ไม่ตรงกัน");
      return;
    }
    setChangingPwd(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: currentPassword || undefined,
          newPassword,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "เปลี่ยนรหัสผ่านไม่สำเร็จ");
        return;
      }
      toast.success("เปลี่ยนรหัสผ่านเรียบร้อยแล้ว");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } finally {
      setChangingPwd(false);
    }
  }

  function toggleModule(key: string) {
    setEnabledModules((prev) =>
      prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim() || undefined,
          billingCycleDay: Number(billingCycleDay),
          enabledModules,
          notifyWeekly,
          notifyMonthly,
          notifyBudgetAlert,
          notifyDailyReminder,
        }),
      });

      const data = (await res.json()) as { user?: UserRecord; error?: string };
      if (!res.ok || !data.user) {
        toast.error(data.error ?? "บันทึกการตั้งค่าไม่สำเร็จ");
        return;
      }

      setUser(data.user);
      toast.success("บันทึกการตั้งค่าเรียบร้อยแล้ว");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleSwitchMockPersona(
    persona: "admin" | "member" | "pending"
  ) {
    const res = await fetch("/api/auth/mock-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ persona }),
    });
    if (!res.ok) {
      toast.error("สลับบัญชีไม่สำเร็จ");
      return;
    }
    await refreshSession();
    toast.success("สลับบัญชีทดสอบเรียบร้อยแล้ว");
    if (persona === "pending") {
      router.push("/pending");
    } else {
      router.push("/dashboard");
    }
    router.refresh();
  }

  async function handleResetMock() {
    const res = await fetch("/api/dev/reset-mock", { method: "POST" });
    if (res.ok) {
      await refreshSession();
      toast.success("รีเซ็ตข้อมูล Mock กลับเป็นค่าเริ่มต้นแล้ว");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">ตั้งค่า</h1>
        <p className="text-sm text-muted-foreground">
          จัดการโปรไฟล์ รอบบิล โมดูลที่แสดงในเมนู และการแจ้งเตือน LINE
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {/* Profile & Billing Cycle */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">โปรไฟล์และรอบบิล</CardTitle>
            <CardDescription>
              กำหนดวันที่เริ่มรอบบิล (1–28) เพื่อใช้คำนวณภาพรวมการเงินรายเดือน
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="set-name">ชื่อที่แสดง</Label>
              <Input
                id="set-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-cycle">วันเริ่มรอบบิล (1–28)</Label>
              <Input
                id="set-cycle"
                type="number"
                min={1}
                max={28}
                value={billingCycleDay}
                onChange={(e) => setBillingCycleDay(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Module Toggle */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <LayoutGrid className="size-4" />
              โมดูลที่แสดงในเมนู
            </CardTitle>
            <CardDescription>
              เปิดหรือปิดฟีเจอร์ที่คุณต้องการใช้งานในแถบเมนูหลัก
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {MODULE_OPTIONS.map((mod) => (
              <div
                key={mod.key}
                className="flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-medium">{mod.label}</div>
                  <div className="text-xs text-muted-foreground">{mod.desc}</div>
                </div>
                <Switch
                  checked={enabledModules.includes(mod.key)}
                  onCheckedChange={() => toggleModule(mod.key)}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* LINE Notifications */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="size-4" />
                การแจ้งเตือนผ่าน LINE
              </CardTitle>
              <Badge variant={user?.lineUserId ? "secondary" : "outline"}>
                {user?.lineUserId ? "ผูกบัญชี LINE แล้ว" : "ยังไม่ผูกบัญชี LINE"}
              </Badge>
            </div>
            <CardDescription>
              เลือกประเภทการแจ้งเตือนที่ต้องการรับผ่าน LINE Official Account
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium">แจ้งเตือนงบประมาณ (80% / 100%)</div>
                <div className="text-xs text-muted-foreground">
                  แจ้งเตือนทันทีเมื่อรายจ่ายในหมวดแตะ 80% หรือเกิน 100%
                </div>
              </div>
              <Switch
                checked={notifyBudgetAlert}
                onCheckedChange={setNotifyBudgetAlert}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium">สรุปรายสัปดาห์</div>
                <div className="text-xs text-muted-foreground">
                  ส่งสรุปยอดใช้จ่ายประจำสัปดาห์ทุกวันอาทิตย์
                </div>
              </div>
              <Switch
                checked={notifyWeekly}
                onCheckedChange={setNotifyWeekly}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium">สรุปรายเดือน</div>
                <div className="text-xs text-muted-foreground">
                  ส่งสรุปรายรับ-รายจ่ายประจำเดือนเมื่อสิ้นรอบบิล
                </div>
              </div>
              <Switch
                checked={notifyMonthly}
                onCheckedChange={setNotifyMonthly}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium">เตือนจดรายจ่ายประจำวัน</div>
                <div className="text-xs text-muted-foreground">
                  ส่งข้อความเตือนช่วงเย็นให้จดรายจ่ายประจำวัน
                </div>
              </div>
              <Switch
                checked={notifyDailyReminder}
                onCheckedChange={setNotifyDailyReminder}
              />
            </div>

            <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                ทดสอบส่งข้อความเข้าแชท LINE ทันที (ต้องแอดเพื่อนบอท LINE OA ก่อน)
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 self-start sm:self-auto"
                disabled={testingLine}
                onClick={handleTestLineNotify}
              >
                {testingLine ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Send className="size-3.5" />
                )}
                ทดสอบส่งแจ้งเตือน LINE
              </Button>
            </div>
          </CardContent>
        </Card>

        <Button type="submit" className="gap-2" disabled={saving}>
          <Save className="size-4" />
          บันทึกการตั้งค่า
        </Button>
      </form>

      {/* Wallets / Bank Accounts Manager */}
      <WalletsManager />

      {/* Personal Categories Manager */}
      <CategoriesManager />

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="size-4" />
            เปลี่ยน / ตั้งรหัสผ่าน
          </CardTitle>
          <CardDescription>
            เปลี่ยนรหัสผ่านสำหรับบัญชีของคุณ (หากเคยเข้าด้วย LINE อย่างเดียว เว้นช่องรหัสผ่านเดิมว่างไว้ได้)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-3 max-w-md">
            <div className="space-y-1.5">
              <Label htmlFor="pwd-current">รหัสผ่านเดิม (ถ้ามี)</Label>
              <Input
                id="pwd-current"
                type="password"
                autoComplete="current-password"
                placeholder="กรอกรหัสผ่านเดิม"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pwd-new">รหัสผ่านใหม่</Label>
              <Input
                id="pwd-new"
                type="password"
                autoComplete="new-password"
                placeholder="อย่างน้อย 6 ตัวอักษร"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pwd-confirm">ยืนยันรหัสผ่านใหม่</Label>
              <Input
                id="pwd-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <Button type="submit" variant="outline" disabled={changingPwd}>
              บันทึกรหัสผ่านใหม่
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Mock Mode Tools */}
      {isMockMode && (
        <Card className="border-dashed">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <FlaskConical className="size-4" />
                เครื่องมือทดสอบ (โหมด Mock)
              </CardTitle>
              <Badge variant="secondary">USE_MOCK=true</Badge>
            </div>
            <CardDescription>
              สลับบัญชีทดสอบอย่างรวดเร็ว หรือรีเซ็ตข้อมูลจำลองทั้งหมดกลับเป็นค่าเริ่มต้น
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => handleSwitchMockPersona("admin")}
            >
              <ShieldCheck className="size-4" />
              สลับเป็น แอดมิน
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => handleSwitchMockPersona("member")}
            >
              <Users className="size-4" />
              สลับเป็น เพื่อน (สมาชิก)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => handleSwitchMockPersona("pending")}
            >
              <KeyRound className="size-4" />
              สลับเป็น ผู้ใช้รออนุมัติ
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="gap-1.5"
              onClick={handleResetMock}
            >
              <RotateCcw className="size-4" />
              รีเซ็ตข้อมูล Mock ทั้งหมด
            </Button>
          </CardContent>
        </Card>
      )}

      {/* App Version Footer */}
      <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
        <span>My Life Hub</span>
        <span className="tabular-nums font-medium">
          v{APP_VERSION} <span className="opacity-70">({APP_COMMIT})</span>
        </span>
      </div>
    </div>
  );
}
