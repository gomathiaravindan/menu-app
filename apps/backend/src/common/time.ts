export const APP_TIME_ZONE = 'Asia/Kolkata';

interface ZonedParts {
  date: string;
  month: string;
  /** HH:MM, 24-hour */
  time: string;
}

/** Returns the calendar date (YYYY-MM-DD), month (YYYY-MM) and time (HH:MM) in IST for an instant. */
export function zonedParts(now: Date = new Date()): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? '';
  const date = `${get('year')}-${get('month')}-${get('day')}`;
  return { date, month: date.slice(0, 7), time: `${get('hour')}:${get('minute')}` };
}

/** Adds whole days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isLastDayOfMonth(date: string): boolean {
  return addDays(date, 1).slice(8) === '01';
}

/** First and last calendar dates (YYYY-MM-DD) of a YYYY-MM month. */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(lastDay).padStart(2, '0')}` };
}

/** Normalises an "H:MM" / "HH:MM" setting; returns the fallback when it is not a valid time. */
export function parseTime(value: string | undefined, fallback: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value ?? '');
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) {
    return fallback;
  }
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

/** "22:00" -> "10:00 PM" */
export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/**
 * Voting for a day's menu closes at the cutoff time (IST) on the evening before.
 * Menus two or more days ahead are always open; today's menu is closed.
 */
export function isVotingOpen(menuDate: string, cutoffTime: string, now: Date = new Date()): boolean {
  const { date, time } = zonedParts(now);
  const tomorrow = addDays(date, 1);
  if (menuDate > tomorrow) {
    return true;
  }
  return menuDate === tomorrow && time < cutoffTime;
}

/** True for Saturday and Sunday. No meals are served on weekends. */
export function isWeekend(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}
