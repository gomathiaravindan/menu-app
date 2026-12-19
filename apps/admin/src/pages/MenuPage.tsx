import { FormEvent, useEffect, useState } from 'react';
import { api, chargedByCount, DaySummary, Dish, groupLabel, GROUPS, isWeekend, Meal, MEAL_ICON, MEAL_LABEL, MEALS, MealSummary, priceLabel, rupees, shortDate, todayIST } from '../api';
import chef from '../assets/chef.png';
import { DayStrip } from './DayStrip';
import { useApi } from './useApi';

export function MenuPage({ onAuthError, initialDate }: { onAuthError: () => void; initialDate?: string }) {
  const [date, setDate] = useState(initialDate ?? nextMealDay());
  const weekend = isWeekend(date);
  // Bumped after a meal is posted or removed, so the day strip refreshes its posted icons.
  const [version, setVersion] = useState(0);

  const { data: day, error, setError, reload } = useApi<DaySummary | null>(
    () => (weekend ? Promise.resolve(null) : api.day(date)),
    [date],
    onAuthError,
  );
  const { data: dishes } = useApi<Dish[]>(() => api.dishes(), [], onAuthError);

  const isPast = date < todayIST();

  return (
    <div className="stack">
      <section className="hero">
        <img className="chef-img" src={chef} alt="Parvathi's Kitchen chef" width={190} height={190} />
        <div>
          <p className="eyebrow">Parvathi's Kitchen</p>
          <h1>What's cooking {date === todayIST(1) ? 'tomorrow' : date === todayIST() ? 'today' : `on ${shortDate(date)}`}?</h1>
          <p>Tick the dishes for breakfast, lunch and dinner, then watch the yes votes and counts come in on the Votes tab.</p>
        </div>
      </section>
      <section className="card">
        <h2>Post menu</h2>
        <p className="muted">
          Post tomorrow's breakfast, lunch and dinner between 5 and 6 PM. If nothing is posted by 6:05 PM you get a
          reminder. There are no meals on Saturday and Sunday. See who is eating on the Votes tab.
        </p>
        <DayStrip date={date} onPick={setDate} version={version} />
        {weekend && <p className="muted">No meals on weekends.</p>}
        {day && !weekend && !isPast && !day.votingOpen && (
          <p className="closed-note">
            ⏰ Voting for {shortDate(date)} closed at 10 PM the night before, so customers can no longer say yes or no
            for it. Post menus for tomorrow or later to collect answers.
          </p>
        )}
        {error && <p className="error">{error}</p>}
      </section>

      {day && dishes && (
        <div className="meals">
          {MEALS.map((meal) => (
            <MealCard
              key={`${date}-${meal}`}
              date={date}
              meal={meal}
              summary={day.meals.find((m) => m.menu.meal === meal)}
              dishes={dishes}
              readOnly={isPast}
              onChanged={() => {
                reload();
                setVersion((v) => v + 1);
              }}
              onError={setError}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function MealCard(props: {
  date: string;
  meal: Meal;
  summary: MealSummary | undefined;
  dishes: Dish[];
  readOnly: boolean;
  onChanged: () => void;
  onError: (e: unknown) => void;
}) {
  const { date, meal, summary, dishes, readOnly, onChanged, onError } = props;
  const posted = (summary?.items ?? []).map((i) => i.dishId).filter((id): id is string => id !== null);
  const postedKey = posted.join(',');
  const [ticked, setTicked] = useState<Set<string>>(new Set(posted));
  const [saved, setSaved] = useState<string | null>(null);

  // Reset ticks only when this meal's posted dishes change, so saving another meal keeps unsaved ticks here.
  useEffect(() => setTicked(new Set(postedKey ? postedKey.split(',') : [])), [postedKey]);

  const label = MEAL_LABEL[meal];
  const legacy = summary !== undefined && summary.items.length === 0;
  // Active dishes of this meal, plus hidden ones that are already on this posted meal.
  const choices = dishes.filter((d) => d.meal === meal && (d.active || posted.includes(d.id)));

  const toggle = (id: string) =>
    setTicked((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.saveMeal(date, meal, [...ticked]);
      setSaved(`${label} posted.`);
      onChanged();
    } catch (err) {
      onError(err);
    }
  };

  const remove = async () => {
    const answered = summary ? summary.yes.length + summary.no.length : 0;
    const question =
      answered > 0
        ? `${answered} customer(s) already answered for ${label.toLowerCase()}. Remove it and their answers?`
        : `Remove ${label.toLowerCase()} for ${date}?`;
    if (!window.confirm(question)) return;
    try {
      await api.deleteMeal(date, meal);
      setSaved(`${label} removed.`);
      onChanged();
    } catch (err) {
      onError(err);
    }
  };

  const fixedTotal = choices
    .filter((d) => ticked.has(d.id) && d.pricing === 'fixed')
    .reduce((sum, d) => sum + d.price, 0);

  return (
    <form className={`card meal-card ${meal}`} onSubmit={save}>
      <div className="meal-head">
        <h2>
          <span className="meal-icon">{MEAL_ICON[meal]}</span>
          {label}
        </h2>
        <span className={summary ? 'pill posted' : 'pill'}>{summary ? 'Posted' : 'Not posted'}</span>
      </div>

      {legacy && (
        <p className="muted small">
          Posted before dishes: “{summary.menu.items}” at {rupees(summary.menu.price)}. Pick dishes and update to
          replace it.
        </p>
      )}

      {choices.length === 0 ? (
        <p className="muted">No {label.toLowerCase()} dishes yet. Add them on the Dishes tab first.</p>
      ) : (
        GROUPS[meal].map((group) => {
          const list = choices.filter((d) => d.group === group);
          if (list.length === 0) return null;
          return (
            <div key={group} className="dish-picker">
              <span className="dish-picker-label">{groupLabel(meal, group)}</span>
              {list.some((d) => ticked.has(d.id)) && (
                <div className="dish-chips">
                  {list
                    .filter((d) => ticked.has(d.id))
                    .map((d) => (
                      <span key={d.id} className="dish-chip">
                        {d.name}
                        <span className="muted small">
                          {' '}
                          {priceLabel(d)}
                          {d.countEnabled ? ' · count' : ''}
                        </span>
                        {!readOnly && (
                          <button
                            type="button"
                            className="chip-x"
                            aria-label={`Remove ${d.name}`}
                            onClick={() => toggle(d.id)}
                          >
                            ✕
                          </button>
                        )}
                      </span>
                    ))}
                </div>
              )}
              {!readOnly && list.some((d) => !ticked.has(d.id)) && (
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) toggle(e.target.value);
                  }}
                >
                  <option value="">+ Add {groupLabel(meal, group).toLowerCase()}…</option>
                  {list
                    .filter((d) => !ticked.has(d.id))
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} — {priceLabel(d)}
                        {d.countEnabled ? ' · count' : ''}
                      </option>
                    ))}
                </select>
              )}
            </div>
          );
        })
      )}

      {ticked.size > 0 && (
        <p className="muted small">
          Fixed part {rupees(fixedTotal)}
          {choices.some((d) => ticked.has(d.id) && chargedByCount(d.pricing)) ? ' + per-piece / per-set dishes × count' : ''}
        </p>
      )}

      {!readOnly && (
        <div className="row meal-actions">
          <button type="submit" disabled={ticked.size === 0}>
            {summary ? 'Update' : 'Post'}
          </button>
          {summary && (
            <button type="button" className="link danger" onClick={remove}>
              Remove
            </button>
          )}
        </div>
      )}
      {saved && <p className="ok">{saved}</p>}
    </form>
  );
}

/** Tomorrow, or the Monday after when tomorrow is a weekend. */
function nextMealDay(): string {
  let offset = 1;
  while (isWeekend(todayIST(offset))) offset++;
  return todayIST(offset);
}
