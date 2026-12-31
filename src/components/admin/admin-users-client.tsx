"use client";

import * as React from "react";
import {
  CheckCircle2,
  Ban,
  Plus,
  Copy,
  Trash2,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
import { toast } from "sonner";
import { formatThaiDate } from "@/lib/date";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  InviteCodeRecord,
  UserRecord,
  UserStatus,
} from "@/modules/auth/auth.types";

export function AdminUsersClient() {
  const { user: currentUser } = useSession();
  const [users, setUsers] = React.useState<UserRecord[]>([]);
  const [invites, setInvites] = React.useState<InviteCodeRecord[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [newCode, setNewCode] = React.useState("");
  const [maxUses, setMaxUses] = React.useState("5");
  const [creatingInvite, setCreatingInvite] = React.useState(false);

  const [resetTarget, setResetTarget] = React.useState<UserRecord | null>(null);
  const [resetPassword, setResetPassword] = React.useState("");
  const [resettingPwd, setResettingPwd] = React.useState(false);

  async function handleAdminResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetPassword.length < 6) {
      toast.error("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    setResettingPwd(true);
    try {
      const res = await fetch(
        `/api/admin/users/${resetTarget.id}/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword: resetPassword }),
        }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "รีเซ็ตรหัสผ่านไม่สำเร็จ");
        return;
      }
      toast.success(`รีเซ็ตรหัสผ่านให้ ${resetTarget.displayName} เรียบร้อยแล้ว`);
      setResetTarget(null);
      setResetPassword("");
    } finally {
      setResettingPwd(false);
    }
  }

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          users: UserRecord[];
          inviteCodes: InviteCodeRecord[];
        };
        setUsers(data.users);
        setInvites(data.inviteCodes);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleStatusChange(userId: string, status: UserStatus) {
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast.error(data.error ?? "อัปเดตสถานะไม่สำเร็จ");
      return;
    }
    toast.success("อัปเดตสถานะผู้ใช้เรียบร้อยแล้ว");
    fetchData();
  }

  async function handleCreateInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!newCode.trim()) {
      toast.error("กรุณากรอกรหัสเชิญ");
      return;
    }
    setCreatingInvite(true);
    try {
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCode.trim().toUpperCase(),
          maxUses: Number(maxUses) || 5,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "สร้างรหัสเชิญไม่สำเร็จ");
        return;
      }
      toast.success("สร้างรหัสเชิญใหม่แล้ว");
      setNewCode("");
      fetchData();
    } finally {
      setCreatingInvite(false);
    }
  }

  async function handleDeleteInvite(id: string) {
    const res = await fetch(`/api/admin/invites/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("ลบรหัสเชิญเรียบร้อยแล้ว");
      fetchData();
    }
  }

  function handleCopy(code: string) {
    navigator.clipboard?.writeText(code);
    toast.success(`คัดลอกรหัส ${code} แล้ว`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <ShieldCheck className="size-6" />
          จัดการผู้ใช้และรหัสเชิญ
        </h1>
        <p className="text-sm text-muted-foreground">
          อนุมัติเพื่อนเข้าใช้งาน ระงับบัญชี และสร้าง Invite Code
        </p>
      </div>

      {/* Users Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">รายชื่อผู้ใช้งานทั้งหมด</CardTitle>
          <CardDescription>
            ผู้ใช้ที่สมัครใหม่จะมีสถานะ &ldquo;รออนุมัติ&rdquo; จนกว่าจะได้รับการอนุมัติหรือใช้รหัสเชิญ
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-36 w-full" />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ชื่อผู้ใช้</TableHead>
                    <TableHead>บทบาท</TableHead>
                    <TableHead>สถานะ</TableHead>
                    <TableHead>เข้าสู่ระบบล่าสุด</TableHead>
                    <TableHead className="text-right">จัดการ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">
                        {u.displayName}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {u.role === "ADMIN" ? "แอดมิน" : "สมาชิก"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {u.status === "ACTIVE" && (
                          <Badge className="bg-emerald-600 text-white">
                            ใช้งานได้
                          </Badge>
                        )}
                        {u.status === "PENDING" && (
                          <Badge variant="secondary">รออนุมัติ</Badge>
                        )}
                        {u.status === "BANNED" && (
                          <Badge variant="destructive">ถูกระงับ</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatThaiDate(u.lastLoginAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        {u.id === currentUser?.id ? (
                          <span className="text-xs text-muted-foreground">
                            (บัญชีของคุณ)
                          </span>
                        ) : (
                          <div className="flex justify-end gap-1.5">
                            {u.status !== "ACTIVE" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1 h-7 text-xs"
                                onClick={() =>
                                  handleStatusChange(u.id, "ACTIVE")
                                }
                              >
                                <CheckCircle2 className="size-3.5 text-emerald-600" />
                                อนุมัติ
                              </Button>
                            )}
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1 h-7 text-xs"
                                onClick={() => {
                                  setResetTarget(u);
                                  setResetPassword("");
                                }}
                              >
                                <KeyRound className="size-3.5" />
                                รีเซ็ตรหัส
                              </Button>
                            {u.status !== "BANNED" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1 h-7 text-xs text-destructive"
                                onClick={() =>
                                  handleStatusChange(u.id, "BANNED")
                                }
                              >
                                <Ban className="size-3.5" />
                                ระงับ
                              </Button>
                            )}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invite Codes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="size-4" />
            จัดการรหัสเชิญ (Invite Codes)
          </CardTitle>
          <CardDescription>
            ส่งรหัสเชิญให้เพื่อนเพื่อเปิดใช้งานบัญชีได้ทันทีโดยไม่ต้องรออนุมัติ
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleCreateInvite}
            className="flex flex-col sm:flex-row gap-2.5 items-end"
          >
            <div className="space-y-1.5 flex-1 w-full">
              <Label htmlFor="inv-code">รหัสเชิญใหม่</Label>
              <Input
                id="inv-code"
                placeholder="เช่น TEAM2026"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              />
            </div>
            <div className="space-y-1.5 w-full sm:w-32">
              <Label htmlFor="inv-max">จำนวนครั้งที่ใช้ได้</Label>
              <Input
                id="inv-max"
                type="number"
                min={1}
                max={100}
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              className="gap-1.5 w-full sm:w-auto"
              disabled={creatingInvite}
            >
              <Plus className="size-4" />
              สร้างรหัส
            </Button>
          </form>

          <div className="divide-y divide-border border rounded-lg">
            {invites.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                ยังไม่มีรหัสเชิญ
              </div>
            ) : (
              invites.map((ic) => (
                <div
                  key={ic.id}
                  className="flex items-center justify-between p-3 gap-3"
                >
                  <div>
                    <div className="font-mono font-semibold text-sm">
                      {ic.code}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      ใช้แล้ว {ic.usedCount} / {ic.maxUses} ครั้ง
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="คัดลอก"
                      onClick={() => handleCopy(ic.code)}
                    >
                      <Copy className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive hover:text-destructive"
                      aria-label="ลบ"
                      onClick={() => handleDeleteInvite(ic.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={resetTarget !== null}
        onOpenChange={(open) => {
          if (!open) setResetTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              รีเซ็ตรหัสผ่าน — {resetTarget?.displayName}
            </DialogTitle>
            <DialogDescription>
              ตั้งรหัสผ่านใหม่ให้ผู้ใช้คนนี้ (อย่างน้อย 6 ตัวอักษร)
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdminResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="admin-reset-pwd">รหัสผ่านใหม่</Label>
              <Input
                id="admin-reset-pwd"
                type="password"
                placeholder="อย่างน้อย 6 ตัวอักษร"
                required
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={resettingPwd}>
              ยืนยันรีเซ็ตรหัสผ่าน
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
