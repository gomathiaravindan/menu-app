import { useState } from 'react';
import { api, MonthBills, rupees, todayIST, TopCustomer } from '../api';
import { useApi } from './useApi';

export function BillsPage({ onAuthError }: { onAuthError: () => void }) {
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const { data, error } = useApi<[MonthBills, TopCustomer[]]>(
    () => Promise.all([api.bills(month), api.topCustomers(month)]),
    [month],
    onAuthError,
  );
  const [bills, top] = data ?? [null, []];

  return (
    <div className="grid">
      <section className="card">
        <h2>Monthly bills</h2>
        <label>
          Month
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </label>
        {error && <p className="error">{error}</p>}
        {bills && (
          <>
            <p className="muted">
              {bills.published
                ? 'Final bills, published to customers.'
                : 'Running total so far. Bills become final on the last day of the month at 6 PM.'}
            </p>
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Meals</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {bills.lines.map((l) => (
                  <tr key={l.userId}>
                    <td>{l.name}</td>
                    <td>{l.meals}</td>
                    <td>{rupees(l.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>Total</th>
                  <th />
                  <th>{rupees(bills.total)}</th>
                </tr>
              </tfoot>
            </table>
          </>
        )}
      </section>

      <section className="card">
        <h2>Valuable customers</h2>
        <p className="muted">Ranked by meals taken this month.</p>
        {top.length === 0 && <p className="muted">No meals yet this month.</p>}
        <ol>
          {top.map((t) => (
            <li key={t.userId}>
              <strong>{t.name}</strong> · {t.meals} meals · {rupees(t.amount)}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
