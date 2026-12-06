export const APP_TIME_ZONE = 'Asia/Kolkata';

interface ZonedParts {
  date: string;
  month: string;
  hour: number;
}

/** Returns the calendar date (YYYY-MM-DD), month (YYYY-MM) and hour in IST for an instant. */
export function zonedParts(now: Date = new Date()): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? '';
  const date = `${get('year')}-${get('month')}-${get('day')}`;
  return { date, month: date.slice(0, 7), hour: Number(get('hour')) };
}

export function isLastDayOfMonth(date: string): boolean {
  const [y, m, d] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d === lastDay;
}

/** First and last calendar dates (YYYY-MM-DD) of a YYYY-MM month. */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(lastDay).padStart(2, '0')}` };
}

/** Voting is open for future dates, and for today until the cutoff hour (IST). */
export function isVotingOpen(menuDate: string, cutoffHour: number, now: Date = new Date()): boolean {
  const { date, hour } = zonedParts(now);
  if (menuDate > date) {
    return true;
  }
  return menuDate === date && hour < cutoffHour;
}
