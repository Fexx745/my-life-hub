import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { getSessionUser } from "@/modules/auth";

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({
    user,
    isMockMode: isMockMode(),
  });
}
