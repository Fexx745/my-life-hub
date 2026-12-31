import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "My Life Hub — ศูนย์รวมการเงินและชีวิตประจำวัน",
    short_name: "Life Hub",
    description:
      "จัดการรายรับ-รายจ่าย งบประมาณ ค่ารายเดือน และโน้ตส่วนตัวในที่เดียว",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#171717",
    lang: "th",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
