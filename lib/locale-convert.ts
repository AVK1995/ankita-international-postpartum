/**
 * Dubai localisation helpers — pure functions, no env access, so they run
 * identically on the server and in the browser (no hydration mismatch).
 *
 *   - INR → AED: prices are entered in rupees (what TeachX charges) and
 *     shown in dirhams, rounded to the nearest whole AED.
 *   - IST → GST: the challenge date + session times are entered in India
 *     Standard Time (UTC+5:30) and shown in Gulf Standard Time (UTC+4,
 *     Asia/Dubai, no DST), so GST = IST − 1h30.
 */

/** Whole dirhams for a rupee amount. `inrPerAed` = how many ₹ buy 1 AED. */
export function inrToAed(inr: number, inrPerAed: number): number {
  return Math.round(inr / inrPerAed);
}

/** "AED 1,250" */
export function formatAed(amount: number): string {
  return `AED ${amount.toLocaleString('en-US')}`;
}

// ── Time parsing ─────────────────────────────────────────────────────────────

/**
 * Parses one time of day: "16:00", "4 PM", "4:30 pm", "10:00 AM", "7PM".
 * Returns 24h hours/minutes, or null if unreadable.
 */
export function parseTimeOfDay(raw: string): { h: number; m: number } | null {
  const s = raw.trim().toUpperCase().replace(/\./g, '');
  const match = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/);
  if (!match) return null;
  let h = Number(match[1]);
  const m = match[2] ? Number(match[2]) : 0;
  const ampm = match[3];
  if (m > 59) return null;
  if (ampm) {
    if (h < 1 || h > 12) return null;
    if (ampm === 'AM') h = h === 12 ? 0 : h;
    else h = h === 12 ? 12 : h + 12;
  } else if (h > 23) {
    return null;
  }
  return { h, m };
}

/** Splits "10 AM, 4 PM & 7 PM" / "10:00,16:00,19:00" / "10am | 4pm and 7pm". */
export function splitTimes(raw: string): string[] {
  return raw
    .split(/,|&|;|\||\band\b/i)
    .map((t) => t.trim())
    .filter(Boolean);
}

// ── IST → GST ────────────────────────────────────────────────────────────────

const GST_ZONE = 'Asia/Dubai';

function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function gstParts(d: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: GST_ZONE,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(d);
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? '';
  return {
    year: get('year'),
    month: get('month'),
    day: Number(get('day')),
    weekday: get('weekday'),
    hour: get('hour'),
    minute: get('minute'),
    dayPeriod: get('dayPeriod').toUpperCase(),
  };
}

/** "8:30 AM" / "2 PM" (whole hours drop the ":00", matching site copy). */
function timeLabel(p: ReturnType<typeof gstParts>): string {
  return p.minute === '00' ? `${p.hour} ${p.dayPeriod}` : `${p.hour}:${p.minute} ${p.dayPeriod}`;
}

/** "a, b & c" */
function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} & ${items[items.length - 1]}`;
}

export interface GstSchedule {
  /** "14th December" — GST calendar date of the earliest session. */
  dateLabel: string;
  /** "Monday, 14th December 2026" — for emails / long-form copy. */
  dateLongLabel: string;
  /** "8:30 AM, 2:30 PM & 5:30 PM GST" */
  timesLabel: string;
  /** Session start instants, earliest first (UTC Date objects). */
  sessions: Date[];
}

/**
 * Converts an IST start date ("2026-12-14") + IST session times into GST
 * display strings. The date shown is the GST date of the earliest session.
 * If the times straddle GST midnight, later sessions on the following GST
 * day are suffixed "(next day)" so the label never lies.
 * Returns null if the date or any time can't be parsed.
 */
export function istScheduleToGst(dateIst: string, timesIst: string): GstSchedule | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIst.trim())) return null;
  const rawTimes = splitTimes(timesIst);
  if (rawTimes.length === 0) return null;

  const sessions: Date[] = [];
  for (const raw of rawTimes) {
    const t = parseTimeOfDay(raw);
    if (!t) return null;
    const hh = String(t.h).padStart(2, '0');
    const mm = String(t.m).padStart(2, '0');
    const d = new Date(`${dateIst.trim()}T${hh}:${mm}:00+05:30`);
    if (Number.isNaN(d.getTime())) return null;
    sessions.push(d);
  }
  sessions.sort((a, b) => a.getTime() - b.getTime());

  const first = gstParts(sessions[0]);
  const firstDayKey = `${first.year}-${first.month}-${first.day}`;
  const labels = sessions.map((s) => {
    const p = gstParts(s);
    const key = `${p.year}-${p.month}-${p.day}`;
    // Sorted earliest-first, so any session on another day is the next day.
    return key === firstDayKey ? timeLabel(p) : `${timeLabel(p)} (next day)`;
  });

  return {
    dateLabel: `${ordinal(first.day)} ${first.month}`,
    dateLongLabel: `${first.weekday}, ${ordinal(first.day)} ${first.month} ${first.year}`,
    timesLabel: `${joinList(labels)} GST`,
    sessions,
  };
}
