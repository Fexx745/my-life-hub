import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { resetMockStore } from "@/lib/mock-store";

export async function POST() {
  if (!isMockMode()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  resetMockStore();
  return NextResponse.json({ ok: true, message: "รีเซ็ตข้อมูล Mock เรียบร้อยแล้ว" });
}
