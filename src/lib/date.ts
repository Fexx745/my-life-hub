import dayjs, { type Dayjs } from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

export const BANGKOK_TZ = "Asia/Bangkok";

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const THAI_MONTHS_FULL = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

export function nowBangkok(): Dayjs {
  return dayjs().tz(BANGKOK_TZ);
}

export function toBangkok(input: string | Date | Dayjs): Dayjs {
  return dayjs(input).tz(BANGKOK_TZ);
}

/**
 * คำนวณ monthYear (YYYY-MM) ของวันที่ระบุตาม billingCycleDay (1–28)
 */
export function getMonthYearForDate(
  input: string | Date | Dayjs,
  billingCycleDay = 1
): string {
  const dt = toBangkok(input);
  const safeDay = Math.min(Math.max(1, billingCycleDay), 28);
  if (safeDay === 1 || dt.date() >= safeDay) {
    return dt.format("YYYY-MM");
  }
  return dt.subtract(1, "month").format("YYYY-MM");
}

/**
 * คำนวณ monthYear (YYYY-MM) ของรอบบิลปัจจุบันตาม billingCycleDay (1–28)
 */
export function getCurrentMonthYear(billingCycleDay = 1): string {
  return getMonthYearForDate(nowBangkok(), billingCycleDay);
}

/**
 * คืนช่วงวันเริ่มต้นและสิ้นสุด (inclusive) ของรอบบิลสำหรับ monthYear (YYYY-MM)
 */
export function getBillingCycleRange(
  monthYear: string,
  billingCycleDay = 1
): { start: Dayjs; end: Dayjs } {
  const safeDay = Math.min(Math.max(1, billingCycleDay), 28);
  const [yearStr, monthStr] = monthYear.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr); // 1-indexed

  const start = dayjs
    .tz(`${year}-${String(month).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`, BANGKOK_TZ)
    .startOf("day");

  if (safeDay === 1) {
    return {
      start,
      end: start.endOf("month"),
    };
  }

  const end = start.add(1, "month").subtract(1, "day").endOf("day");
  return { start, end };
}

export function getPreviousMonthYear(monthYear: string): string {
  const [yearStr, monthStr] = monthYear.split("-");
  return dayjs
    .tz(`${yearStr}-${monthStr}-01`, BANGKOK_TZ)
    .subtract(1, "month")
    .format("YYYY-MM");
}

export function formatThaiDate(input: string | Date | Dayjs): string {
  const d = toBangkok(input);
  const buddhistYear = d.year() + 543;
  return `${d.date()} ${THAI_MONTHS_SHORT[d.month()]} ${buddhistYear}`;
}

export function formatThaiDateTime(input: string | Date | Dayjs): string {
  const d = toBangkok(input);
  return `${formatThaiDate(d)} ${d.format("HH:mm")} น.`;
}

export function formatThaiMonthYear(
  monthYear: string,
  short = false
): string {
  const [yearStr, monthStr] = monthYear.split("-");
  const monthIdx = Number(monthStr) - 1;
  const buddhistYear = Number(yearStr) + 543;
  const monthName = short
    ? THAI_MONTHS_SHORT[monthIdx]
    : THAI_MONTHS_FULL[monthIdx];
  return `${monthName ?? monthStr} ${buddhistYear}`;
}
