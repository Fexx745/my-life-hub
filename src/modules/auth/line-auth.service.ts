import { getEnv } from "@/lib/env";

export interface VerifiedLineProfile {
  lineUserId: string;
  displayName: string;
  avatarUrl: string | null;
}

export async function verifyLineIdToken(
  idToken: string
): Promise<VerifiedLineProfile> {
  const env = getEnv();
  const liffChannelId = env.nextPublicLiffId?.split("-")[0];
  const clientId = liffChannelId || env.lineChannelId;
  if (!clientId) {
    throw new Error("LINE_CHANNEL_ID หรือ NEXT_PUBLIC_LIFF_ID ยังไม่ได้ถูกตั้งค่า");
  }

  const body = new URLSearchParams({
    id_token: idToken,
    client_id: clientId,
  });

  const res = await fetch("https://api.line.me/oauth2/v2.1/verify", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`ยืนยัน LINE ID Token ไม่สำเร็จ (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    sub?: string;
    name?: string;
    picture?: string;
  };

  if (!data.sub) {
    throw new Error("ไม่พบ LINE User ID (sub) จากการยืนยันโทเค็น");
  }

  return {
    lineUserId: data.sub,
    displayName: data.name ?? "ผู้ใช้ LINE",
    avatarUrl: data.picture ?? null,
  };
}
