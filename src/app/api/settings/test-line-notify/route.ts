import { NextResponse } from "next/server";
import { formatThaiDateTime, nowBangkok } from "@/lib/date";
import { getSessionUser } from "@/modules/auth";
import { getLineGateway } from "@/modules/line";

export async function POST() {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  if (!user.lineUserId) {
    return NextResponse.json(
      {
        error:
          "บัญชีนี้ยังไม่ได้ผูกกับ LINE — กรุณาสมัครหรือเข้าสู่ระบบผ่าน LINE LIFF เพื่อบันทึก LINE ID ก่อนครับ",
      },
      { status: 400 }
    );
  }

  try {
    const gateway = getLineGateway();
    const sentAt = formatThaiDateTime(nowBangkok());
    await gateway.pushMessage(user.lineUserId, user.id, [
      {
        type: "text",
        text: `🔔 ทดสอบการแจ้งเตือนจาก My Life Hub สำเร็จ!\nบัญชี: ${user.displayName}\nเวลา: ${sentAt}`,
      },
    ]);

    return NextResponse.json({
      ok: true,
      message: "ส่งข้อความทดสอบไปยัง LINE เรียบร้อยแล้ว",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "ไม่สามารถส่งข้อความไปยัง LINE ได้";
    return NextResponse.json(
      {
        error: `ส่งแจ้งเตือนไม่สำเร็จ (${message}) — กรุณาเช็กว่าแอดเพื่อนบอท LINE OA และตั้งค่า LINE_CHANNEL_ACCESS_TOKEN ถูกต้อง`,
      },
      { status: 500 }
    );
  }
}
