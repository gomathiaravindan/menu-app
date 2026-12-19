import { useEffect, useState } from 'react';
import { DatePicker } from './DatePicker';
import { api, isWeekend, Meal, MEAL_ICON, MEAL_LABEL, MEALS, todayIST } from '../api';

const DAYS_SHOWN = 14;

const parts = (date: string) => {
  const d = new Date(`${date}T00:00:00`);
  return {
    weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
    day: d.getDate(),
    month: d.toLocaleDateString('en-IN', { month: 'short' }),
  };
};

/**
 * Two weeks of day tiles from today: pick a day to post its meals. Each tile shows which meals are
 * already posted (☕ 🍛 🍲 lit up). Weekends are greyed out. A small date box picks any other date.
 */
export function DayStrip(props: { date: string; onPick: (date: string) => void; version: number }) {
  const { date, onPick, version } = props;
  const dates = Array.from({ length: DAYS_SHOWN }, (_, i) => todayIST(i));
  const [posted, setPosted] = useState<Map<string, Meal[]>>(new Map());

  useEffect(() => {
    const months = [...new Set(dates.map((d) => d.slice(0, 7)))];
    let alive = true;
    Promise.all(months.map((m) => api.month(m)))
      .then((all) => {
        if (!alive) return;
        setPosted(new Map(all.flat().map((d) => [d.date, d.meals.map((m) => m.meal)])));
      })
      .catch(() => undefined); // the dots are a hint; the meal cards below show the real state
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, dates[0]]);

  const outside = !dates.includes(date);

  return (
    <div className="day-strip-wrap">
      <div className="day-strip" role="listbox" aria-label="Choose a day">
        {dates.map((d, i) => {
          const p = parts(d);
          const weekend = isWeekend(d);
          const meals = posted.get(d) ?? [];
          const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : p.weekday;
          return (
            <button
              key={d}
              type="button"
              role="option"
              aria-selected={d === date}
              className={`day-tile ${d === date ? 'selected' : ''} ${weekend ? 'weekend' : ''} ${
                p.day === 1 || i === 0 ? 'month-start' : ''
              }`}
              disabled={weekend}
              title={weekend ? 'No meals on weekends' : undefined}
              onClick={() => onPick(d)}
            >
              <span className="day-label">{label}</span>
              <span className="day-num">{p.day}</span>
              <span className="day-month">{p.month}</span>
              <span className="day-meals">
                {weekend
                  ? 'Off'
                  : MEALS.map((m) => (
                      <span
                        key={m}
                        className={meals.includes(m) ? 'lit' : ''}
                        title={`${MEAL_LABEL[m]} ${meals.includes(m) ? 'posted' : 'not posted'}`}
                      >
                        {MEAL_ICON[m]}
                      </span>
                    ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="other-date">
        <span>Other date</span>
        <DatePicker value={date} onChange={onPick} highlight={outside} />
      </div>
    </div>
  );
}
