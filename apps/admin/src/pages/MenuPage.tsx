import { FormEvent, useEffect, useState } from 'react';
import { api, todayIST, VoteSummary } from '../api';
import { useApi } from './useApi';

export function MenuPage({ onAuthError }: { onAuthError: () => void }) {
  const [date, setDate] = useState(todayIST(1));
  const [items, setItems] = useState('');
  const [price, setPrice] = useState(100);
  const [saved, setSaved] = useState<string | null>(null);

  const {
    data: summary,
    error,
    setError,
    reload,
  } = useApi<VoteSummary | null>(
    () => api.votes(date).catch((e: { status?: number }) => (e.status === 404 ? null : Promise.reject(e))),
    [date],
    onAuthError,
  );

  useEffect(() => {
    setItems(summary?.menu.items ?? '');
    if (summary) setPrice(summary.menu.price);
    setSaved(null);
  }, [summary]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.saveMenu(date, items, price);
      setSaved('Menu posted. Customers can now mark yes or no.');
      reload();
    } catch (err) {
      setError(err);
    }
  };

  const isPast = date < todayIST();

  return (
    <div className="grid">
      <form className="card" onSubmit={save}>
        <h2>Post menu</h2>
        <p className="muted">
          Post tomorrow's menu between 5 and 6 PM. If it is missing at 6:05 PM you get a reminder.
        </p>
        <label>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="row">
          <button type="button" className="link" onClick={() => setDate(todayIST())}>
            Today
          </button>
          <button type="button" className="link" onClick={() => setDate(todayIST(1))}>
            Tomorrow
          </button>
        </div>
        <label>
          Menu
          <textarea
            rows={4}
            value={items}
            disabled={isPast}
            onChange={(e) => setItems(e.target.value)}
            placeholder="Rice, sambar, poriyal, curd"
          />
        </label>
        <label>
          Price per meal (₹)
          <input
            type="number"
            min={0}
            value={price}
            disabled={isPast}
            onChange={(e) => setPrice(Number(e.target.value))}
          />
        </label>
        {!isPast && (
          <button type="submit" disabled={!items.trim()}>
            {summary ? 'Update menu' : 'Post menu'}
          </button>
        )}
        {saved && <p className="ok">{saved}</p>}
        {error && <p className="error">{error}</p>}
      </form>

      <section className="card">
        <h2>Vote count</h2>
        {!summary && <p className="muted">No menu posted for {date} yet.</p>}
        {summary && (
          <>
            <p className="big">{summary.yes.length} meals to prepare</p>
            <p className="muted">
              {summary.votingOpen
                ? 'Voting is open until 10 PM the night before, so the count can still change.'
                : 'Voting is closed. This is the final count.'}
            </p>
            <h3>Yes ({summary.yes.length})</h3>
            <p>{summary.yes.map((p) => p.name).join(', ') || '—'}</p>
            <h3>No ({summary.no.length})</h3>
            <p>{summary.no.map((p) => p.name).join(', ') || '—'}</p>
            <h3>Not voted ({summary.notVoted.length})</h3>
            <p>{summary.notVoted.map((p) => p.name).join(', ') || '—'}</p>
            <button className="link" onClick={reload}>
              Refresh
            </button>
          </>
        )}
      </section>
    </div>
  );
}
