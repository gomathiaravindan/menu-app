import { useEffect, useState } from 'react';
import {
  api,
  countLabel,
  DaySummary,
  isWeekend,
  Meal,
  MEAL_ICON,
  MEAL_LABEL,
  MEALS,
  Person,
  shortDate,
  todayIST,
} from '../api';
import { useApi } from './useApi';

type Answer = 'yes' | 'no' | 'none';

interface CustomerRow {
  person: Person;
  answers: Partial<Record<Meal, Answer>>;
  /** For yes answers: "Dosa 3, Vada 1", or null when a count is missing */
  counts: Partial<Record<Meal, string | null>>;
}

/** Moves a YYYY-MM-DD date by whole days, skipping Saturday and Sunday. */
function shiftWeekday(date: string, by: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  do {
    d.setUTCDate(d.getUTCDate() + by);
  } while ([0, 6].includes(d.getUTCDay()));
  return d.toISOString().slice(0, 10);
}

/** One row per customer with their answer for each posted meal, sorted by name. */
function customerRows(day: DaySummary): CustomerRow[] {
  const rows = new Map<string, CustomerRow>();
  const add = (person: Person, meal: Meal, answer: Answer) => {
    const row = rows.get(person.id) ?? { person: { id: person.id, name: person.name }, answers: {}, counts: {} };
    row.answers[meal] = answer;
    rows.set(person.id, row);
    return row;
  };
  for (const m of day.meals) {
    const counted = m.items.filter((i) => i.countEnabled);
    m.yes.forEach((p) => {
      const row = add(p, m.menu.meal, 'yes');
      row.counts[m.menu.meal] = p.missing
        ? null
        : counted
            .filter((i) => (p.counts[i.id] ?? 0) > 0)
            .map((i) => (i.choice ? i.name : countLabel(i, p.counts[i.id]!)))
            .join(', ');
    });
    m.no.forEach((p) => add(p, m.menu.meal, 'no'));
    m.notVoted.forEach((p) => add(p, m.menu.meal, 'none'));
  }
  return [...rows.values()].sort((a, b) => a.person.name.localeCompare(b.person.name));
}

const ANSWER_TEXT: Record<Answer, string> = { yes: '✓ Yes', no: '✗ No', none: '–' };

export function VotesPage({ onAuthError }: { onAuthError: () => void }) {
  const [date, setDate] = useState(() => {
    const tomorrow = todayIST(1);
    return isWeekend(tomorrow) ? shiftWeekday(tomorrow, 1) : tomorrow;
  });
  const weekend = isWeekend(date);
  const {
    data: day,
    error,
    reload,
  } = useApi<DaySummary | null>(() => (weekend ? Promise.resolve(null) : api.day(date)), [date], onAuthError);

  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  useEffect(() => setSent(null), [date]);

  const posted = MEALS.filter((meal) => day?.meals.some((m) => m.menu.meal === meal));
  const rows = day ? customerRows(day) : [];
  const count = (meal: Meal, answer: Answer) => rows.filter((r) => r.answers[meal] === answer).length;
  // Only meals still open can be answered, so only those count towards the reminder.
  const open = posted.filter((meal) => day?.mealsOpen[meal]);
  const pending = rows.filter((r) =>
    open.some(
      (meal) => (r.answers[meal] ?? 'none') === 'none' || (r.answers[meal] === 'yes' && r.counts[meal] === null),
    ),
  );

  const remind = async () => {
    const names = pending.map((r) => r.person.name).join(', ');
    if (!window.confirm(`Send a reminder to ${pending.length} customer(s) who have not answered?\n\n${names}`)) return;
    setSending(true);
    setSent(null);
    try {
      const result = await api.remind(date);
      setSent(`Reminder sent to ${result.sent} customer(s).`);
    } catch (err) {
      setSent(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="card">
      <div className="votes-head">
        <div className="row month-nav">
          <button className="link" onClick={() => setDate(shiftWeekday(date, -1))} aria-label="Previous day">
            ◀
          </button>
          <h2>{shortDate(date)}</h2>
          <button className="link" onClick={() => setDate(shiftWeekday(date, 1))} aria-label="Next day">
            ▶
          </button>
        </div>
        <div className="date-bar">
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <button className="link" onClick={reload}>
            Refresh
          </button>
        </div>
      </div>

      {day && (
        <div className="remind-bar">
          <p className="muted">
            {day.votingOpen
              ? 'Breakfast and lunch can be answered until 10 PM the night before (automatic reminder at 9 PM); dinner until 6 PM on the day (reminder at 5:30 PM). Closed meals show final answers.'
              : 'Voting is closed. These are the final answers.'}
          </p>
          {day.votingOpen && posted.length > 0 && (
            <button type="button" onClick={remind} disabled={sending || pending.length === 0}>
              {pending.length === 0 ? 'Everyone has answered' : `🔔 Send reminder (${pending.length})`}
            </button>
          )}
        </div>
      )}
      {sent && <p className="ok">{sent}</p>}
      {error && <p className="error">{error}</p>}
      {weekend && <p className="muted">No meals on weekends.</p>}
      {day && posted.length === 0 && <p className="muted">No meals posted for this day.</p>}

      {day && posted.length > 0 && (
        <table className="votes-table">
          <thead>
            <tr>
              <th>Customer</th>
              {posted.map((meal) => (
                <th key={meal}>
                  {MEAL_ICON[meal]} {MEAL_LABEL[meal]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={posted.length + 1} className="muted">
                  No active customers.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.person.id}>
                <td>{r.person.name}</td>
                {posted.map((meal) => {
                  const answer = r.answers[meal] ?? 'none';
                  const counts = r.counts[meal];
                  return (
                    <td key={meal} className={`answer ${answer}`}>
                      {ANSWER_TEXT[answer]}
                      {answer === 'yes' && counts === null && <span className="count-missing"> · count missing</span>}
                      {answer === 'yes' && counts && <span className="answer-counts"> · {counts}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>To prepare</th>
              {posted.map((meal) => (
                <th key={meal}>
                  {count(meal, 'yes')}
                  <span className="muted">
                    {' '}
                    · {count(meal, 'no')} no · {count(meal, 'none')} not voted
                  </span>
                </th>
              ))}
            </tr>
          </tfoot>
        </table>
      )}

      {day && day.meals.some((m) => m.items.some((i) => i.countEnabled)) && (
        <div className="dish-totals">
          <h3>Dishes to make</h3>
          {day.meals.map((m) => {
            const counted = m.items.filter((i) => i.countEnabled);
            if (counted.length === 0) return null;
            return (
              <p key={m.menu.id}>
                <strong>
                  {MEAL_ICON[m.menu.meal]} {MEAL_LABEL[m.menu.meal]}:
                </strong>{' '}
                {counted
                  .map((i) => (i.choice ? `${i.name} ${i.total} of ${m.yes.length}` : countLabel(i, i.total)))
                  .join(' · ')}
              </p>
            );
          })}
        </div>
      )}
    </section>
  );
}
