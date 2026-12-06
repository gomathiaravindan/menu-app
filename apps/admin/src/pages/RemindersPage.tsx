import { api, Reminder } from '../api';
import { useApi } from './useApi';

export function RemindersPage({ onAuthError, onRead }: { onAuthError: () => void; onRead: () => void }) {
  const { data, error, setError, reload } = useApi<Reminder[]>(() => api.reminders(), [], onAuthError);

  const read = async (r: Reminder) => {
    try {
      await api.markRead(r.id);
      onRead();
      reload();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <section className="card">
      <h2>Reminders</h2>
      <p className="muted">
        You get a reminder at 6:05 PM if tomorrow's menu is not posted, and the final count at 10 PM when voting closes.
      </p>
      {error && <p className="error">{error}</p>}
      {data?.length === 0 && <p className="muted">No reminders yet.</p>}
      <ul className="reminders">
        {data?.map((r) => (
          <li key={r.id} className={r.read ? 'muted' : ''}>
            <strong>{r.title}</strong>
            <span>{r.body}</span>
            <small>{new Date(r.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</small>
            {!r.read && (
              <button className="link" onClick={() => read(r)}>
                Mark read
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
