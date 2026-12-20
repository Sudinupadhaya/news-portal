import NepaliDate from "nepali-date-converter";

const MONTHS = ["वैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज", "कात्तिक", "मंसिर", "पुस", "माघ", "फागुन", "चैत"];
const WEEKDAYS = ["आइतबार", "सोमबार", "मंगलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"];
const KATHMANDU_OFFSET_MS = (5 * 60 + 45) * 60_000;

export function nepaliDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => "०१२३४५६७८९"[Number(digit)]);
}

/** Shift to Nepal time so the UTC getters read as the clock in Kathmandu. */
function inKathmandu(date: Date): Date {
  return new Date(date.getTime() + KATHMANDU_OFFSET_MS);
}

export function formatDate(value: string | Date, options: { weekday?: boolean } = {}): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = inKathmandu(date);
  const bs = new NepaliDate(
    new Date(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()),
  ).getBS();
  const text = `${nepaliDigits(bs.year)} ${MONTHS[bs.month]} ${nepaliDigits(bs.date)}`;
  return options.weekday ? `${text}, ${WEEKDAYS[local.getUTCDay()]}` : text;
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = inKathmandu(date);
  const minutes = String(local.getUTCMinutes()).padStart(2, "0");
  return `${formatDate(date)}, ${nepaliDigits(`${local.getUTCHours()}:${minutes}`)} बजे`;
}

export function timeAgo(value: string, now = Date.now()): string {
  const minutes = Math.floor((now - new Date(value).getTime()) / 60_000);
  if (Number.isNaN(minutes)) return "";
  if (minutes < 1) return "भर्खरै";
  if (minutes < 60) return `${nepaliDigits(minutes)} मिनेटअघि`;
  if (minutes < 24 * 60) return `${nepaliDigits(Math.floor(minutes / 60))} घण्टाअघि`;
  return formatDate(value);
}
