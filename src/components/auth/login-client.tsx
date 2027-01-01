"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Users,
  UserPlus,
  FlaskConical,
  Wallet,
  Loader2,
  KeyRound,
  LogIn,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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
import { BANK_PRESETS } from "@/components/finance/bank-presets";

interface LoginClientProps {
  isMockMode: boolean;
  liffId?: string;
}

export function LoginClient({ isMockMode, liffId }: LoginClientProps) {
  const router = useRouter();
  const [loading, setLoading] = React.useState<string | null>(null);
  const [inviteCode, setInviteCode] = React.useState("");
  const [newUserName, setNewUserName] = React.useState("");

  // Credentials mode state
  const [authTab, setAuthTab] = React.useState<"login" | "register">("login");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [selectedBankCodes, setSelectedBankCodes] = React.useState<string[]>([
    "CASH",
    "KBANK",
  ]);
  const [lineError, setLineError] = React.useState<string | null>(null);
  const [linkedLineToken, setLinkedLineToken] = React.useState<string | null>(
    null
  );
  const [linkedLineName, setLinkedLineName] = React.useState<string | null>(
    null
  );
  const autoLoginAttemptedRef = React.useRef(false);

  async function handleMockLogin(persona: "admin" | "member" | "pending" | "new") {
    setLoading(persona);
    try {
      const res = await fetch("/api/auth/mock-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          persona,
          displayName: persona === "new" ? newUserName || undefined : undefined,
          inviteCode:
            persona === "pending" || persona === "new"
              ? inviteCode || undefined
              : undefined,
        }),
      });

      const data = (await res.json()) as {
        user?: { status: string; displayName: string };
        error?: string;
        inviteError?: string;
      };

      if (!res.ok || !data.user) {
        toast.error(data.error ?? "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }

      if (data.inviteError) {
        toast.warning(data.inviteError);
      } else {
        toast.success(`เข้าสู่ระบบในชื่อ ${data.user.displayName}`);
      }

      router.push(data.user.status === "PENDING" ? "/pending" : "/dashboard");
      router.refresh();
    } catch {
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setLoading(null);
    }
  }

  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading("credentials");
    try {
      const isRegister = authTab === "register";
      const url = isRegister ? "/api/auth/register" : "/api/auth/login";
      const initialWallets = BANK_PRESETS.filter((b) =>
        selectedBankCodes.includes(b.code)
      ).map((b) => ({ name: b.name, color: b.color }));

      const payload = isRegister
        ? {
          username: username.trim(),
          password,
          displayName: displayName.trim(),
          inviteCode: inviteCode.trim() || undefined,
          lineIdToken: linkedLineToken || undefined,
          initialWallets:
            initialWallets.length > 0 ? initialWallets : undefined,
        }
        : {
          username: username.trim(),
          password,
        };

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        user?: { status: string; displayName: string };
        error?: string;
      };

      if (!res.ok || !data.user) {
        toast.error(
          data.error ??
          (isRegister ? "สมัครสมาชิกไม่สำเร็จ" : "เข้าสู่ระบบไม่สำเร็จ")
        );
        return;
      }

      toast.success(
        isRegister
          ? `สมัครสมาชิกสำเร็จ ยินดีต้อนรับ ${data.user.displayName}`
          : `ยินดีต้อนรับกลับ ${data.user.displayName}`
      );
      window.location.assign(
        data.user.status === "PENDING" ? "/pending" : "/dashboard"
      );
    } catch {
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setLoading(null);
    }
  }

  const completeLineAuth = React.useCallback(
    async (idToken: string, onUnauthorized?: () => void) => {
      setLineError(null);
      const res = await fetch("/api/auth/line", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          inviteCode: inviteCode || undefined,
        }),
      });

      const data = (await res.json()) as {
        user?: { status: string; displayName: string };
        needsRegistration?: boolean;
        lineProfile?: { displayName: string; avatarUrl: string | null };
        error?: string;
      };

      if (res.ok && data.needsRegistration) {
        setLinkedLineToken(idToken);
        setLinkedLineName(data.lineProfile?.displayName ?? "บัญชี LINE");
        setDisplayName((prev) => prev || data.lineProfile?.displayName || "");
        setAuthTab("register");
        toast.info(
          "เชื่อมต่อบัญชี LINE แล้ว กรุณาตั้งชื่อผู้ใช้และรหัสผ่านเพื่อสมัครสมาชิก"
        );
        return;
      }

      if (!res.ok || !data.user) {
        if (res.status === 401) {
          onUnauthorized?.();
        }
        const msg = data.error ?? "เข้าสู่ระบบด้วย LINE ไม่สำเร็จ";
        setLineError(msg);
        toast.error(msg);
        return;
      }

      toast.success(`ยินดีต้อนรับ ${data.user.displayName}`);
      window.location.assign(
        data.user.status === "PENDING" ? "/pending" : "/dashboard"
      );
    },
    [inviteCode]
  );

  // Auto-complete LINE LIFF login once on mount if already logged in or redirected back from LINE OAuth
  React.useEffect(() => {
    if (isMockMode || !liffId || autoLoginAttemptedRef.current) return;
    autoLoginAttemptedRef.current = true;

    const params = new URLSearchParams(window.location.search);
    const justLoggedOut = params.get("loggedOut") === "1";

    let active = true;
    (async () => {
      try {
        const liff = (await import("@line/liff")).default;
        await liff.init({ liffId });
        if (!active) return;

        // If user explicitly logged out, clear external LIFF session and stay on /login
        if (justLoggedOut) {
          if (!liff.isInClient() && liff.isLoggedIn()) {
            try {
              liff.logout();
            } catch {
              // ignore
            }
          }
          return;
        }

        if (liff.isLoggedIn()) {
          setLoading("line");
          const idToken = liff.getIDToken();
          if (idToken) {
            await completeLineAuth(idToken, () => {
              try {
                liff.logout();
              } catch {
                // ignore
              }
            });
          } else {
            const msg =
              "ไม่สามารถอ่าน LINE ID Token ได้ (กรุณาเปิด scope openid ใน LINE Developers → LIFF)";
            setLineError(msg);
            toast.error(msg);
          }
        }
      } catch (err) {
        console.error("LINE LIFF init error:", err);
        const msg =
          err instanceof Error
            ? `LINE LIFF init ผิดพลาด: ${err.message}`
            : "เกิดข้อผิดพลาดขณะเริ่มต้น LINE LIFF";
        setLineError(msg);
      } finally {
        if (active) setLoading(null);
      }
    })();

    return () => {
      active = false;
    };
  }, [isMockMode, liffId, completeLineAuth]);

  async function handleLineLogin() {
    if (!liffId) {
      const msg = "ยังไม่ได้ตั้งค่า NEXT_PUBLIC_LIFF_ID";
      setLineError(msg);
      toast.error(msg);
      return;
    }

    setLineError(null);
    setLoading("line");
    try {
      const liff = (await import("@line/liff")).default;
      await liff.init({ liffId });
      if (!liff.isLoggedIn()) {
        liff.login({ redirectUri: `${window.location.origin}/login` });
        return;
      }

      const idToken = liff.getIDToken();
      if (!idToken) {
        const msg =
          "ไม่สามารถอ่าน LINE ID Token ได้ (กรุณาเปิด scope openid ใน LINE Developers → LIFF)";
        setLineError(msg);
        toast.error(msg);
        return;
      }

      await completeLineAuth(idToken, () => {
        try {
          liff.logout();
        } catch {
          // ignore
        }
      });
    } catch (err) {
      console.error("LINE LIFF login error:", err);
      const msg =
        err instanceof Error
          ? err.message
          : "เกิดข้อผิดพลาดขณะเชื่อมต่อ LINE LIFF";
      setLineError(msg);
      toast.error(msg);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto size-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center">
            <Wallet className="size-6" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-2">
              <CardTitle className="text-2xl">My Life Hub</CardTitle>
              {isMockMode && (
                <Badge variant="secondary" className="gap-1">
                  <FlaskConical className="size-3" />
                  โหมด Mock
                </Badge>
              )}
            </div>
            <CardDescription>
              ศูนย์รวมการเงิน โน้ต และค่ารายเดือนสำหรับคุณและกลุ่มเพื่อน
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {isMockMode ? (
            <>
              <div className="space-y-2.5">
                <Button
                  className="w-full justify-start gap-3 h-12"
                  disabled={loading !== null}
                  onClick={() => handleMockLogin("admin")}
                >
                  {loading === "admin" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="size-4" />
                  )}
                  <div className="text-left">
                    <div className="text-sm font-medium">ต้น (แอดมิน)</div>
                    <div className="text-[11px] opacity-80">
                      เข้าถึงครบทุกหน้า + จัดการผู้ใช้และ Invite Code
                    </div>
                  </div>
                </Button>

                <Button
                  variant="secondary"
                  className="w-full justify-start gap-3 h-12"
                  disabled={loading !== null}
                  onClick={() => handleMockLogin("member")}
                >
                  {loading === "member" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Users className="size-4" />
                  )}
                  <div className="text-left">
                    <div className="text-sm font-medium">
                      มิ้นท์ (เพื่อน / สมาชิก)
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      ทดสอบการใช้งานบัญชีสมาชิกทั่วไป (รอบบิลวันที่ 25)
                    </div>
                  </div>
                </Button>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">
                    หรือทดลองเป็นผู้ใช้ใหม่
                  </span>
                </div>
              </div>

              <div className="space-y-3 rounded-lg border border-border p-3.5 bg-muted/20">
                <div className="space-y-1.5">
                  <Label htmlFor="newUserName">ชื่อที่แสดง (ไม่บังคับ)</Label>
                  <Input
                    id="newUserName"
                    placeholder="เช่น นนท์ (เพื่อนใหม่)"
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inviteCode">
                    รหัสเชิญ / Invite Code (ไม่บังคับ)
                  </Label>
                  <Input
                    id="inviteCode"
                    placeholder="ลองใส่ FRIEND2026 หรือเว้นว่างเพื่อรออนุมัติ"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    variant="outline"
                    disabled={loading !== null}
                    onClick={() => handleMockLogin("pending")}
                    className="gap-1.5"
                  >
                    {loading === "pending" ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <KeyRound className="size-4" />
                    )}
                    บาส (รออนุมัติ)
                  </Button>
                  <Button
                    variant="outline"
                    disabled={loading !== null}
                    onClick={() => handleMockLogin("new")}
                    className="gap-1.5"
                  >
                    {loading === "new" ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <UserPlus className="size-4" />
                    )}
                    สร้างผู้ใช้ใหม่
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Tabs: Login / Register */}
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                <button
                  type="button"
                  onClick={() => setAuthTab("login")}
                  className={cn(
                    "py-2 text-sm font-medium rounded-md transition-colors",
                    authTab === "login"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  เข้าสู่ระบบ
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab("register")}
                  className={cn(
                    "py-2 text-sm font-medium rounded-md transition-colors",
                    authTab === "register"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  สมัครสมาชิก
                </button>
              </div>

              <form onSubmit={handleCredentialsSubmit} className="space-y-3">
                {authTab === "register" && linkedLineToken && (
                  <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                    เชื่อมต่อกับ LINE ({linkedLineName}) แล้ว — ตั้งชื่อผู้ใช้และรหัสผ่านเพื่อสมัครสมาชิกและบันทึก LINE ID
                  </div>
                )}

                {authTab === "register" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="cred-displayName">ชื่อที่แสดง</Label>
                    <Input
                      id="cred-displayName"
                      placeholder="เช่น ต้น"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="cred-username">ชื่อผู้ใช้ (Username)</Label>
                  <Input
                    id="cred-username"
                    placeholder="Username"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cred-password">รหัสผ่าน</Label>
                  <Input
                    id="cred-password"
                    type="password"
                    placeholder={
                      authTab === "register"
                        ? "อย่างน้อย 6 ตัวอักษร"
                        : "กรอกรหัสผ่าน"
                    }
                    autoComplete={
                      authTab === "register" ? "new-password" : "current-password"
                    }
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                {authTab === "register" && (
                  <>
                    <div className="space-y-1.5">
                      <Label>เลือกบัญชีธนาคาร / กระเป๋าที่คุณใช้</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {BANK_PRESETS.map((bank) => {
                          const checked = selectedBankCodes.includes(bank.code);
                          return (
                            <button
                              key={bank.code}
                              type="button"
                              onClick={() =>
                                setSelectedBankCodes((prev) =>
                                  prev.includes(bank.code)
                                    ? prev.filter((c) => c !== bank.code)
                                    : [...prev, bank.code]
                                )
                              }
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                                checked
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border text-muted-foreground hover:bg-muted"
                              )}
                            >
                              <span
                                className="size-2 rounded-full"
                                style={{ backgroundColor: bank.color }}
                              />
                              {bank.code === "CASH" ? "เงินสด" : bank.code}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        เพิ่ม แก้ไข หรืออัปโหลดโลโก้ธนาคารทีหลังได้ในหน้าตั้งค่า
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="realInviteCode">
                        รหัสเชิญ (ถ้ามี — ผู้ใช้คนแรกไม่ต้องใส่)
                      </Label>
                      <Input
                        id="realInviteCode"
                        placeholder="กรอกรหัสเชิญ (ถ้ามี)"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                      />
                    </div>
                  </>
                )}

                <Button
                  type="submit"
                  className="w-full h-11 gap-2"
                  disabled={loading !== null}
                >
                  {loading === "credentials" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : authTab === "register" ? (
                    <UserPlus className="size-4" />
                  ) : (
                    <LogIn className="size-4" />
                  )}
                  {authTab === "register" ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}
                </Button>
              </form>

              {liffId && (
                <>
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-border" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-card px-2 text-muted-foreground">
                        หรือ
                      </span>
                    </div>
                  </div>

                  <Button
                    type="button"
                    className="w-full h-11 bg-[#06C755] hover:bg-[#05b34c] text-white"
                    disabled={loading !== null}
                    onClick={handleLineLogin}
                  >
                    {loading === "line" && (
                      <Loader2 className="size-4 mr-2 animate-spin" />
                    )}
                    เข้าสู่ระบบด้วย LINE
                  </Button>

                  {lineError && (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive break-words">
                      {lineError}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
