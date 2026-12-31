import { NextResponse } from "next/server";
import { getAuthRepository, getSessionUser } from "@/modules/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE" || user.role !== "ADMIN") {
    return NextResponse.json({ error: "เฉพาะผู้ดูแลระบบเท่านั้น" }, { status: 403 });
  }

  const repo = await getAuthRepository();
  const [users, inviteCodes] = await Promise.all([
    repo.listUsers(),
    repo.listInviteCodes(),
  ]);

  return NextResponse.json({ users, inviteCodes });
}
