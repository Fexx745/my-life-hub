import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthRepository, getSessionUser } from "@/modules/auth";
import { hashPassword, verifyPassword } from "@/modules/auth/password";

const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(6, "รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร")
    .max(100),
});

export async function POST(request: Request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser || sessionUser.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getAuthRepository();
  const userWithPwd = await repo.findUserWithPasswordById(sessionUser.id);
  if (!userWithPwd) {
    return NextResponse.json({ error: "ไม่พบข้อมูลผู้ใช้" }, { status: 404 });
  }

  // If user already has a password, verify currentPassword first
  if (userWithPwd.passwordHash) {
    if (
      !parsed.data.currentPassword ||
      !verifyPassword(parsed.data.currentPassword, userWithPwd.passwordHash)
    ) {
      return NextResponse.json(
        { error: "รหัสผ่านเดิมไม่ถูกต้อง" },
        { status: 400 }
      );
    }
  }

  await repo.updateUserPassword(
    sessionUser.id,
    hashPassword(parsed.data.newPassword)
  );
  return NextResponse.json({ ok: true });
}
