/**
 * Strict automated 1 Check-In + 1 Check-Out per day rules
 * Ported directly from Zexovo_School/lib/biometric/attendance-engine.ts & rules.ts
 */

export interface LocalDateTime {
  dateStr: string; // YYYY-MM-DD
  timeStr: string; // HH:MM:SS
  hhmm: string; // HH:MM
}

export function getLocalDateTime(now: Date = new Date(), timeZone = "Asia/Kolkata"): LocalDateTime {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const hour = parts.hour === "24" ? "00" : parts.hour;
  const dateStr = `${parts.year}-${parts.month}-${parts.day}`;
  const timeStr = `${hour}:${parts.minute}:${parts.second}`;
  return {
    dateStr,
    timeStr,
    hhmm: `${hour}:${parts.minute}`,
  };
}

export function timeToMinutes(t: string): number {
  const match = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if (!match) return 0;
  let hh = Number(match[1]) || 0;
  const mm = Number(match[2]) || 0;
  const ss = Number(match[3]) || 0;
  const ampm = match[4]?.toUpperCase();
  if (ampm === "PM" && hh < 12) hh += 12;
  if (ampm === "AM" && hh === 12) hh = 0;
  return hh * 60 + mm + ss / 60;
}

export function getShiftStartTime(shift: string | undefined): string {
  if (!shift) return "09:00:00";
  const lower = shift.toLowerCase();
  if (lower.includes("morning") || lower.includes("6 am")) return "06:00:00";
  if (lower.includes("evening") || lower.includes("2 pm")) return "14:00:00";
  return "09:00:00";
}

export function computeLateStatus(
  checkInTime: string,
  shiftStartTime: string,
  graceMinutes = 15
): { isLate: boolean; lateMinutes: number } {
  const inMin = timeToMinutes(checkInTime);
  const startMin = timeToMinutes(shiftStartTime);
  const diff = Math.floor(inMin - startMin);
  if (diff > graceMinutes) {
    return { isLate: true, lateMinutes: diff };
  }
  return { isLate: false, lateMinutes: 0 };
}

export function computeWorkedHours(checkInTime: string, checkOutTime: string): number {
  const mins = timeToMinutes(checkOutTime) - timeToMinutes(checkInTime);
  return Math.max(0, Math.round((mins / 60) * 100) / 100);
}

export function isWithinCooldown(
  lastTimestampIso: string | undefined,
  now: Date,
  cooldownSeconds: number
): boolean {
  if (!lastTimestampIso) return false;
  const elapsedMs = now.getTime() - new Date(lastTimestampIso).getTime();
  return elapsedMs >= 0 && elapsedMs < cooldownSeconds * 1000;
}
