import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/modules/auth";

export async function POST() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
