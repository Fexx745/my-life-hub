"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Clock, KeyRound, LogOut, Loader2, FlaskConical } from "lucide-react";
import { toast } from "sonner";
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

interface PendingClientProps {
  displayName: string;
  isMockMode: boolean;
}

export function PendingClient({ displayName, isMockMode }: PendingClientProps) {
  const router = useRouter();
  const [code, setCode] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleRedeem(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) {
      toast.error("กรุณากรอกรหัสเชิญ");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "รหัสเชิญไม่ถูกต้อง");
        return;
      }

      toast.success("ยืนยันรหัสเชิญสำเร็จ! ยินดีต้อนรับเข้าสู่ระบบ");
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login?loggedOut=1");
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto size-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Clock className="size-6" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-2">
              <CardTitle className="text-xl">บัญชีของคุณกำลังรออนุมัติ</CardTitle>
              {isMockMode && (
                <Badge variant="secondary" className="gap-1">
                  <FlaskConical className="size-3" />
                  โหมด Mock
                </Badge>
              )}
            </div>
            <CardDescription>
              สวัสดีคุณ <strong>{displayName}</strong> — กรุณารอผู้ดูแลระบบอนุมัติ
              หรือกรอกรหัสเชิญด้านล่างเพื่อเข้าใช้งานทันที
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <form onSubmit={handleRedeem} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pendingInviteCode">รหัสเชิญ (Invite Code)</Label>
              <Input
                id="pendingInviteCode"
                placeholder={
                  isMockMode ? "เช่น FRIEND2026 หรือ LIFEHUB99" : "กรอกรหัสเชิญ"
                }
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full gap-2" disabled={submitting}>
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <KeyRound className="size-4" />
              )}
              ยืนยันรหัสเชิญเพื่อเปิดใช้งาน
            </Button>
          </form>

          <Button
            variant="ghost"
            className="w-full gap-2 text-muted-foreground"
            onClick={handleLogout}
          >
            <LogOut className="size-4" />
            ออกจากระบบ / สลับบัญชี
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
