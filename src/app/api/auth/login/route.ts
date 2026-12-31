import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthRepository, setSessionCookie } from "@/modules/auth";
import { verifyPassword } from "@/modules/auth/password";

const loginSchema = z.object({
  username: z.string().trim().min(1, "กรุณากรอกชื่อผู้ใช้"),
  password: z.string().min(1, "กรุณากรอกรหัสผ่าน"),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลเข้าสู่ระบบไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getAuthRepository();
  const user = await repo.findUserByUsername(parsed.data.username);
  if (!user || !user.passwordHash) {
    return NextResponse.json(
      { error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" },
      { status: 401 }
    );
  }

  if (!verifyPassword(parsed.data.password, user.passwordHash)) {
    return NextResponse.json(
      { error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" },
      { status: 401 }
    );
  }

  if (user.status === "BANNED") {
    return NextResponse.json(
      { error: "บัญชีนี้ถูกระงับการใช้งาน" },
      { status: 403 }
    );
  }

  await repo.updateLastLogin(user.id);
  await setSessionCookie({ userId: user.id, role: user.role });

  const { passwordHash: _ignored, ...publicUser } = user;
  void _ignored;
  return NextResponse.json({ user: publicUser });
}
