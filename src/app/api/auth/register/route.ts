import { NextResponse } from "next/server";
import { z } from "zod";
import { isMockMode } from "@/lib/env";
import { getAuthRepository, setSessionCookie } from "@/modules/auth";
import { verifyLineIdToken } from "@/modules/auth/line-auth.service";
import { hashPassword } from "@/modules/auth/password";

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "ชื่อผู้ใช้ต้องมีอย่างน้อย 3 ตัวอักษร")
    .max(32, "ชื่อผู้ใช้ต้องไม่เกิน 32 ตัวอักษร")
    .regex(
      /^[a-zA-Z0-9_.-]+$/,
      "ชื่อผู้ใช้ใช้ได้เฉพาะตัวอักษรภาษาอังกฤษ ตัวเลข และ _ . -"
    ),
  password: z
    .string()
    .min(6, "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร")
    .max(100),
  displayName: z
    .string()
    .trim()
    .min(1, "กรุณาระบุชื่อที่แสดง")
    .max(60),
  inviteCode: z.string().trim().optional(),
  lineIdToken: z.string().min(1).optional(),
  initialWallets: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        color: z.string().nullable().optional(),
      })
    )
    .max(15)
    .optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลการสมัครไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getAuthRepository();
  const normalizedUsername = parsed.data.username.toLowerCase();

  const existing = await repo.findUserByUsername(normalizedUsername);
  if (existing) {
    return NextResponse.json(
      { error: "ชื่อผู้ใช้นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น" },
      { status: 409 }
    );
  }

  let lineUserId: string | null = null;
  let avatarUrl: string | null = null;

  if (parsed.data.lineIdToken && !isMockMode()) {
    try {
      const profile = await verifyLineIdToken(parsed.data.lineIdToken);
      const existingLine = await repo.findUserByLineUserId(profile.lineUserId);
      if (existingLine) {
        return NextResponse.json(
          { error: "บัญชี LINE นี้ถูกผูกกับผู้ใช้อื่นแล้ว กรุณากดเข้าสู่ระบบด้วย LINE" },
          { status: 409 }
        );
      }
      lineUserId = profile.lineUserId;
      avatarUrl = profile.avatarUrl;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "ยืนยันโทเค็น LINE ไม่สำเร็จ";
      return NextResponse.json({ error: message }, { status: 401 });
    }
  }

  const isFirstUser = (await repo.countUsers()) === 0;
  let user = await repo.createUser({
    username: normalizedUsername,
    passwordHash: hashPassword(parsed.data.password),
    displayName: parsed.data.displayName,
    lineUserId,
    avatarUrl,
    role: isFirstUser ? "ADMIN" : "MEMBER",
    status: isFirstUser ? "ACTIVE" : "PENDING",
    initialWallets: parsed.data.initialWallets,
  });

  if (!isFirstUser && parsed.data.inviteCode) {
    const redeemed = await repo.redeemInviteCode(
      user.id,
      parsed.data.inviteCode
    );
    if (redeemed.ok) {
      user = redeemed.user;
    }
  }

  await setSessionCookie({ userId: user.id, role: user.role });
  return NextResponse.json({ user }, { status: 201 });
}
