/**
 * Time helpers. The database stores UTC; people see and type times in their
 * own timezone (profiles.timezone, default Asia/Kolkata). Uses Intl only.
 */
export const DEFAULT_TZ = "Asia/Kolkata";

function partsInTz(date: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute"), s: get("second") };
}

/** Offset of `tz` from UTC at `date`, in milliseconds. */
function offsetMs(date: Date, tz: string) {
  const p = partsInTz(date, tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - Math.floor(date.getTime() / 1000) * 1000;
}

/** "2026-12-05T18:30" typed in `tz` -> UTC ISO string. Null if invalid. */
export function zonedLocalToUtc(local: string, tz: string = DEFAULT_TZ): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const naive = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let utc = naive - offsetMs(new Date(naive), tz);
  utc = naive - offsetMs(new Date(utc), tz); // refine across DST edges
  return new Date(utc).toISOString();
}

/** UTC ISO -> "YYYY-MM-DDTHH:mm" in `tz` (for <input type="datetime-local">). */
export function utcToZonedLocal(iso: string, tz: string = DEFAULT_TZ): string {
  const p = partsInTz(new Date(iso), tz);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}`;
}

export function formatDateTime(iso: string, tz: string = DEFAULT_TZ) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(new Date(iso));
}

export function formatDate(iso: string, tz: string = DEFAULT_TZ) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: tz }).format(new Date(iso));
}

export function formatTime(iso: string, tz: string = DEFAULT_TZ) {
  return new Intl.DateTimeFormat("en-IN", { timeStyle: "short", timeZone: tz }).format(new Date(iso));
}

/** Short tz label like "IST" for showing next to times. */
export function tzAbbrev(tz: string = DEFAULT_TZ, at: Date = new Date()) {
  return (
    new Intl.DateTimeFormat("en-IN", { timeZone: tz, timeZoneName: "short" })
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")?.value ?? tz
  );
}
