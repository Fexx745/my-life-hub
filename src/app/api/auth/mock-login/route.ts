import { NextResponse } from "next/server";
import { z } from "zod";
import { isMockMode } from "@/lib/env";
import { getAuthRepository, setSessionCookie } from "@/modules/auth";

const mockLoginSchema = z.object({
  persona: z.enum(["admin", "member", "pending", "new"]),
  displayName: z.string().trim().min(1).max(60).optional(),
  inviteCode: z.string().trim().optional(),
});

export async function POST(request: Request) {
  if (!isMockMode()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = mockLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "ข้อมูลการเข้าสู่ระบบไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getAuthRepository();
  const { persona, displayName, inviteCode } = parsed.data;

  let user = null;

  if (persona === "admin") {
    user = await repo.findUserById("user-admin-1");
  } else if (persona === "member") {
    user = await repo.findUserById("user-member-1");
  } else if (persona === "pending") {
    user = await repo.findUserById("user-pending-1");
  } else {
    const suffix = Date.now().toString().slice(-4);
    user = await repo.createUser({
      lineUserId: `U_MOCK_NEW_${suffix}`,
      displayName: displayName || `ผู้ใช้ใหม่ #${suffix}`,
      role: "MEMBER",
      status: "PENDING",
    });
  }

  if (!user) {
    return NextResponse.json(
      { error: "ไม่พบบัญชีทดสอบที่เลือก" },
      { status: 404 }
    );
  }

  if (user.status === "BANNED") {
    return NextResponse.json(
      { error: "บัญชีนี้ถูกระงับการใช้งาน" },
      { status: 403 }
    );
  }

  await repo.updateLastLogin(user.id);

  if (inviteCode && user.status === "PENDING") {
    const redeemed = await repo.redeemInviteCode(user.id, inviteCode);
    if (!redeemed.ok) {
      await setSessionCookie({ userId: user.id, role: user.role });
      return NextResponse.json(
        {
          user,
          inviteError: redeemed.error,
        },
        { status: 200 }
      );
    }
    user = redeemed.user;
  }

  await setSessionCookie({ userId: user.id, role: user.role });
  return NextResponse.json({ user });
}
