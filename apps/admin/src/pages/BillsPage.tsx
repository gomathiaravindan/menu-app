import { Fragment, useState } from 'react';
import { api, MonthBills, rupees, todayIST, TopCustomer } from '../api';
import { BillDetails } from './BillDetails';
import { MonthPicker } from './DatePicker';
import { Insights } from './Insights';
import { useApi } from './useApi';

export function BillsPage({ onAuthError }: { onAuthError: () => void }) {
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const [open, setOpen] = useState<string | null>(null);
  const { data, error } = useApi<[MonthBills, TopCustomer[]]>(
    () => Promise.all([api.bills(month), api.topCustomers(month)]),
    [month],
    onAuthError,
  );
  const [bills, top] = data ?? [null, []];
  // The leaderboard shows once the month is over: on its last day, once bills are final, or for past months.
  const today = todayIST();
  const monthEnded = month < today.slice(0, 7) || Boolean(bills?.published) || isLastDayOfMonth(today);

  return (
    <div className="grid">
      <section className="card">
        <h2>Monthly bills</h2>
        <div className="field">
          <span className="field-label">Month</span>
          <MonthPicker
            value={month}
            onChange={(m) => {
              setMonth(m);
              setOpen(null);
            }}
          />
        </div>
        {error && <p className="error">{error}</p>}
        {bills && (
          <>
            <p className="muted">
              {bills.published
                ? 'Final bills, published to customers.'
                : 'Running total so far. Bills become final on the last day of the month at 6 PM.'}{' '}
              Click a customer to see each day's meals.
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
                  <Fragment key={l.userId}>
                    <tr className="clickable" onClick={() => setOpen(open === l.userId ? null : l.userId)}>
                      <td>
                        {open === l.userId ? '▾' : '▸'} {l.name}
                      </td>
                      <td>{l.meals}</td>
                      <td>{rupees(l.amount)}</td>
                    </tr>
                    {open === l.userId && (
                      <tr>
                        <td colSpan={3}>
                          <BillDetails userId={l.userId} name={l.name} month={month} onAuthError={onAuthError} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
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
        {!monthEnded ? (
          <>
            <h2>📊 This month so far</h2>
            <p className="muted">Valuable customers are revealed at the end of the month.</p>
            <Insights month={month} bills={bills} onAuthError={onAuthError} />
          </>
        ) : (
          <>
        <h2>Valuable customers</h2>
        <p className="muted">Ranked by meals taken this month.</p>
        {top.length === 0 && <p className="muted">No meals yet this month.</p>}
        {top.length > 0 && (
          <ol className="leaderboard">
            {top.map((t) => {
              const badge = badgeFor(t.rank);
              return (
                <li key={t.userId} className={`leader rank-${Math.min(t.rank, 4)}`}>
                  <span className="medal" aria-label={`Rank ${t.rank}`}>
                    {badge.medal ?? `#${t.rank}`}
                  </span>
                  <span className="avatar-badge">
                    {t.rank === 1 && <span className="crown">👑</span>}
                    {initials(t.name)}
                  </span>
                  <span className="leader-main">
                    <strong>{t.name}</strong>
                    <span className="leader-title">{badge.title}</span>
                    <span className="leader-bar">
                      <span style={{ width: `${Math.max(6, (t.meals / top[0]!.meals) * 100)}%` }} />
                    </span>
                  </span>
                  <span className="leader-stats">
                    <strong>{t.meals} 🍽️</strong>
                    <span className="muted small">{rupees(t.amount)}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
          </>
        )}
      </section>
    </div>
  );
}

const BADGES: Record<number, { medal: string; title: string }> = {
  1: { medal: '🥇', title: '🏆 Kitchen champion' },
  2: { medal: '🥈', title: '⭐ Super regular' },
  3: { medal: '🥉', title: '💛 Loyal foodie' },
};

function badgeFor(rank: number): { medal?: string; title: string } {
  return BADGES[rank] ?? { title: '😋 Happy eater' };
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

function isLastDayOfMonth(date: string): boolean {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return d.getDate() === 1;
}
