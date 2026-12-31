import { NextResponse } from "next/server";
import { getAuthRepository, getSessionUser } from "@/modules/auth";

export async function POST() {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const authRepo = await getAuthRepository();
  await authRepo.restoreSystemCategories(user.id);
  return NextResponse.json({ ok: true });
}
