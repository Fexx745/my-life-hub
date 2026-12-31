import { NextResponse } from "next/server";
import { z } from "zod";
import { isMockMode } from "@/lib/env";
import { getAuthRepository, setSessionCookie } from "@/modules/auth";
import { verifyLineIdToken } from "@/modules/auth/line-auth.service";

const lineLoginSchema = z.object({
  idToken: z.string().min(1, "ต้องระบุ idToken"),
  inviteCode: z.string().trim().optional(),
});

export async function POST(request: Request) {
  if (isMockMode()) {
    return NextResponse.json(
      { error: "กำลังอยู่ในโหมด Mock กรุณาใช้ /api/auth/mock-login" },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = lineLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "ข้อมูล LINE Login ไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  try {
    const profile = await verifyLineIdToken(parsed.data.idToken);
    const repo = await getAuthRepository();

    let user = await repo.findUserByLineUserId(profile.lineUserId);
    if (!user) {
      return NextResponse.json({
        needsRegistration: true,
        lineProfile: {
          displayName: profile.displayName,
          avatarUrl: profile.avatarUrl,
        },
      });
    }

    if (user.status === "BANNED") {
      return NextResponse.json(
        { error: "บัญชีนี้ถูกระงับการใช้งาน" },
        { status: 403 }
      );
    }

    await repo.updateLastLogin(user.id);

    if (parsed.data.inviteCode && user.status === "PENDING") {
      const redeemed = await repo.redeemInviteCode(
        user.id,
        parsed.data.inviteCode
      );
      if (redeemed.ok) {
        user = redeemed.user;
      }
    }

    await setSessionCookie({ userId: user.id, role: user.role });
    return NextResponse.json({ user });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "ไม่สามารถยืนยันตัวตนกับ LINE ได้";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
