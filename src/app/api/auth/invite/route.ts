import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthRepository, getSessionUser } from "@/modules/auth";

const inviteSchema = z.object({
  code: z.string().trim().min(1, "กรุณากรอกรหัสเชิญ"),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "กรุณากรอกรหัสเชิญ" }, { status: 400 });
  }

  const repo = await getAuthRepository();
  const result = await repo.redeemInviteCode(user.id, parsed.data.code);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ user: result.user });
}
