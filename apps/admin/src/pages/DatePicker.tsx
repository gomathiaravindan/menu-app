import { useEffect, useRef, useState } from 'react';
import { api, isWeekend, todayIST } from '../api';

/** Closes a popover on a click outside it or on Escape. */
function useDismiss(open: boolean, box: React.RefObject<HTMLDivElement | null>, close: () => void): void {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, box, close]);
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const pad = (n: number) => String(n).padStart(2, '0');
const shift = (month: string, by: number): string => {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
const monthTitle = (month: string) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const fieldText = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** The month's days laid out Monday-first, with blanks before the 1st. */
function grid(month: string): (string | null)[] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(y, m - 1, 1);
  const days = new Date(y, m, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday = 0
  return [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: days }, (_, i) => `${month}-${pad(i + 1)}`),
  ];
}

/**
 * A date field that opens the kitchen's own calendar: weekends greyed (no meals), today ringed,
 * the chosen day in saffron, and a dot on days that already have meals posted.
 */
export function DatePicker(props: { value: string; onChange: (date: string) => void; highlight?: boolean }) {
  const { value, onChange, highlight } = props;
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value.slice(0, 7));
  const [posted, setPosted] = useState<Set<string>>(new Set());
  const box = useRef<HTMLDivElement>(null);
  const today = todayIST();

  // Open on the chosen date's month.
  useEffect(() => {
    if (open) setMonth(value.slice(0, 7));
  }, [open, value]);

  useDismiss(open, box, () => setOpen(false));

  // Which days of the shown month have meals posted.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    api
      .month(month)
      .then((days) => alive && setPosted(new Set(days.filter((d) => d.meals.length > 0).map((d) => d.date))))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [open, month]);

  const pick = (date: string) => {
    onChange(date);
    setOpen(false);
  };

  return (
    <div className="date-picker" ref={box}>
      <button
        type="button"
        className={`date-field ${open || highlight ? 'active' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="date-field-icon" aria-hidden>
          📅
        </span>
        {fieldText(value)}
        <span className="date-field-caret" aria-hidden>
          ▾
        </span>
      </button>

      {open && (
        <div className="calendar-pop" role="dialog" aria-label="Choose a date">
          <div className="calendar-head">
            <button type="button" className="cal-nav" onClick={() => setMonth(shift(month, -1))} aria-label="Previous month">
              ‹
            </button>
            <strong>{monthTitle(month)}</strong>
            <button type="button" className="cal-nav" onClick={() => setMonth(shift(month, 1))} aria-label="Next month">
              ›
            </button>
          </div>
          <div className="calendar-grid">
            {WEEKDAYS.map((w, i) => (
              <span key={w} className={`cal-weekday ${i >= 5 ? 'weekend' : ''}`}>
                {w}
              </span>
            ))}
            {grid(month).map((d, i) =>
              d === null ? (
                <span key={`blank-${i}`} />
              ) : (
                <button
                  key={d}
                  type="button"
                  className={[
                    'cal-day',
                    d === value && 'selected',
                    d === today && 'today',
                    d < today && 'past',
                    isWeekend(d) && 'weekend',
                    posted.has(d) && 'posted',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={isWeekend(d)}
                  title={isWeekend(d) ? 'No meals on weekends' : posted.has(d) ? 'Meals posted' : undefined}
                  onClick={() => pick(d)}
                >
                  {Number(d.slice(8))}
                </button>
              ),
            )}
          </div>
          <div className="calendar-foot">
            <span className="cal-legend">
              <span className="dot" /> meals posted
            </span>
            <button type="button" className="cal-today" onClick={() => pick(isWeekend(today) ? value : today)} disabled={isWeekend(today)}>
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A month field (YYYY-MM) with the kitchen's own month grid: this month ringed, the chosen month in
 * saffron, upcoming months shown lighter. Any year can be browsed.
 */
export function MonthPicker(props: { value: string; onChange: (month: string) => void }) {
  const { value, onChange } = props;
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number(value.slice(0, 4)));
  const box = useRef<HTMLDivElement>(null);
  const thisMonth = todayIST().slice(0, 7);

  useEffect(() => {
    if (open) setYear(Number(value.slice(0, 4)));
  }, [open, value]);
  useDismiss(open, box, () => setOpen(false));

  const pick = (month: string) => {
    onChange(month);
    setOpen(false);
  };

  return (
    <div className="date-picker" ref={box}>
      <button
        type="button"
        className={`date-field ${open ? 'active' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="date-field-icon" aria-hidden>
          🗓️
        </span>
        {monthTitle(value)}
        <span className="date-field-caret" aria-hidden>
          ▾
        </span>
      </button>

      {open && (
        <div className="calendar-pop align-left" role="dialog" aria-label="Choose a month">
          <div className="calendar-head">
            <button type="button" className="cal-nav" onClick={() => setYear(year - 1)} aria-label="Previous year">
              ‹
            </button>
            <strong>{year}</strong>
            <button
              type="button"
              className="cal-nav"
              onClick={() => setYear(year + 1)}
              aria-label="Next year"
            >
              ›
            </button>
          </div>
          <div className="month-grid">
            {MONTH_SHORT.map((name, i) => {
              const m = `${year}-${pad(i + 1)}`;
              const future = m > thisMonth;
              return (
                <button
                  key={m}
                  type="button"
                  className={['cal-month', m === value && 'selected', m === thisMonth && 'today', future && 'future']
                    .filter(Boolean)
                    .join(' ')}
                  title={future ? 'Upcoming month: bills fill in as meals are taken' : undefined}
                  onClick={() => pick(m)}
                >
                  {name}
                </button>
              );
            })}
          </div>
          <div className="calendar-foot">
            <span className="cal-legend">Bills are final on the last day at 6 PM</span>
            <button type="button" className="cal-today" onClick={() => pick(thisMonth)}>
              This month
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
