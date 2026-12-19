import { api, BillDetails as Details, MEAL_LABEL, rupees, shortDate } from '../api';
import { useApi } from './useApi';

/** One customer's month: total first, then each day's meals and prices. */
export function BillDetails(props: { userId: string; name: string; month: string; onAuthError: () => void }) {
  const { userId, name, month, onAuthError } = props;
  const { data, error } = useApi<Details>(() => api.billDetails(userId, month), [userId, month], onAuthError);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  return (
    <div className="bill-details">
      <p>
        <strong>{name}</strong>: {rupees(data.amount)} for {data.meals} meals
      </p>
      {data.days.length === 0 && <p className="muted">No meals this month.</p>}
      {data.days.map((day) => (
        <div key={day.date} className="bill-day">
          <div className="bill-line">
            <strong>{shortDate(day.date)}</strong>
            <strong>{rupees(day.total)}</strong>
          </div>
          {day.meals.map((m) => (
            <div key={m.meal} className="bill-meal">
              <div className="bill-line">
                <span>{MEAL_LABEL[m.meal]}</span>
                <span>{rupees(m.price)}</span>
              </div>
              {m.lines.map((l, i) => (
                <div key={i} className="bill-line sub">
                  <span className="muted">
                    {l.name}
                    {l.count !== null ? ` · ${l.count} × ${rupees(l.unitPrice)}` : ''}
                  </span>
                  <span className="muted">{rupees(l.amount)}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
