import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { getMockStore } from "@/lib/mock-store";

export async function GET() {
  if (!isMockMode()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const store = getMockStore();
  return NextResponse.json({
    sentMessages: store.sentMessages,
    notificationLogs: store.notificationLogs,
  });
}
