import { useState } from 'react';
import { api, countLabel, MEAL_ICON, MEAL_LABEL, MEALS, MonthDay, shortDate, todayIST } from '../api';
import { useApi } from './useApi';

/** Moves a YYYY-MM month by a number of months. */
function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

const monthTitle = (month: string): string =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

export function MonthPage({ onAuthError, onOpenDay }: { onAuthError: () => void; onOpenDay: (date: string) => void }) {
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const { data: days, error } = useApi<MonthDay[]>(() => api.month(month), [month], onAuthError);

  return (
    <section className="card">
      <div className="row month-nav">
        <button className="link" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
          ◀
        </button>
        <h2>{monthTitle(month)}</h2>
        <button className="link" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">
          ▶
        </button>
      </div>
      <p className="muted">✓ said yes · ✗ said no. Click a day to edit its meals.</p>
      {error && <p className="error">{error}</p>}
      {days && (
        <table className="month">
          <thead>
            <tr>
              <th>Date</th>
              {MEALS.map((m) => (
                <th key={m}>
                  {MEAL_ICON[m]} {MEAL_LABEL[m]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((day) =>
              day.weekend ? (
                <tr key={day.date} className="weekend">
                  <td>{shortDate(day.date)}</td>
                  <td colSpan={3}>Weekend</td>
                </tr>
              ) : (
                <tr key={day.date} className="clickable" onClick={() => onOpenDay(day.date)}>
                  <td>{shortDate(day.date)}</td>
                  {MEALS.map((meal) => {
                    const m = day.meals.find((x) => x.meal === meal);
                    return (
                      <td key={meal}>
                        {m ? (
                          <>
                            <div>{m.items}</div>
                            <div className="muted">
                              ✓ {m.yes} · ✗ {m.no}
                            </div>
                            {m.counts.length > 0 && (
                              <div className="month-counts">{m.counts.map((c) => countLabel(c, c.total)).join(' · ')}</div>
                            )}
                          </>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ),
            )}
          </tbody>
        </table>
      )}
    </section>
  );
}
