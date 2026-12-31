"use client";

import * as React from "react";
import { RotateCcw, CheckCircle2, FlaskConical } from "lucide-react";
import { toast } from "sonner";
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

export function Phase1DashboardPlaceholder() {
  const { user, isMockMode, refreshSession } = useSession();
  const [resetting, setResetting] = React.useState(false);

  async function handleResetMock() {
    setResetting(true);
    try {
      const res = await fetch("/api/dev/reset-mock", { method: "POST" });
      if (!res.ok) {
        toast.error("ไม่สามารถรีเซ็ตข้อมูล Mock ได้");
        return;
      }
      await refreshSession();
      toast.success("รีเซ็ตข้อมูล Mock กลับเป็นค่าเริ่มต้นแล้ว");
    } catch {
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            สวัสดี, {user?.displayName ?? "ผู้ใช้งาน"}
          </h1>
          <p className="text-sm text-muted-foreground">
            โครงสร้าง Phase 1 (Auth, Session JWT, Mock Store, App Shell) พร้อมใช้งานแล้ว
          </p>
        </div>
        {isMockMode && (
          <Button
            variant="outline"
            size="sm"
            className="gap-2 self-start sm:self-auto"
            disabled={resetting}
            onClick={handleResetMock}
          >
            <RotateCcw className="size-4" />
            รีเซ็ตข้อมูล Mock
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="size-5 text-emerald-500" />
              สถานะระบบ Phase 1
            </CardTitle>
            {isMockMode && (
              <Badge variant="secondary" className="gap-1">
                <FlaskConical className="size-3" />
                USE_MOCK=true
              </Badge>
            )}
          </div>
          <CardDescription>
            หน้า Dashboard เต็มรูปแบบพร้อม KPI Cards, กราฟ Recharts, งบประมาณ และ Export CSV
            จะถูกเพิ่มใน Phase 2
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm space-y-2 text-muted-foreground">
          <p>
            • บทบาทปัจจุบัน:{" "}
            <strong className="text-foreground">
              {user?.role === "ADMIN" ? "แอดมิน (ADMIN)" : "สมาชิก (MEMBER)"}
            </strong>
          </p>
          <p>
            • วันเริ่มรอบบิล:{" "}
            <strong className="text-foreground">
              วันที่ {user?.billingCycleDay ?? 1} ของทุกเดือน
            </strong>
          </p>
          <p>
            • โมดูลที่เปิดใช้งาน:{" "}
            <strong className="text-foreground">
              {(user?.enabledModules ?? []).join(", ")}
            </strong>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
