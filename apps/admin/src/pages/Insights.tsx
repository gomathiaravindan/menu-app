import { api, countLabel, MEAL_ICON, MEAL_LABEL, MEALS, MonthBills, MonthDay, rupees, shortDate, todayIST } from '../api';
import { useApi } from './useApi';

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const weekday = (date: string) => new Date(`${date}T00:00:00`).getDay();

/**
 * How the month is going, shown on the Bills tab until month end (when the valuable customers
 * leaderboard takes its place). Everything is worked out from the month's menus, answers and bills.
 */
export function Insights(props: { month: string; bills: MonthBills | null; onAuthError: () => void }) {
  const { month, bills, onAuthError } = props;
  const { data: days, error } = useApi<MonthDay[]>(() => api.month(month), [month], onAuthError);

  if (error) return <p className="error">{error}</p>;
  if (!days || !bills) return <p className="muted">Working out this month's numbers…</p>;

  const today = todayIST();
  const mealDays = days.filter((d) => !d.weekend);
  const sofar = mealDays.filter((d) => d.date <= today);
  const served = sofar.flatMap((d) => d.meals);
  if (served.length === 0) {
    return <p className="muted">No meals served yet this month. Insights appear after the first day.</p>;
  }

  // Money and meals so far, and where the month is heading at this pace.
  const revenue = bills.total;
  const mealsTaken = bills.lines.reduce((s, l) => s + l.meals, 0);
  const eaters = bills.lines.filter((l) => l.meals > 0).length;
  const daysWithMeals = sofar.filter((d) => d.meals.length > 0).length;
  const projected = daysWithMeals > 0 ? Math.round((revenue / daysWithMeals) * mealDays.length) : 0;

  // Which meal is most popular (yes answers).
  const byMeal = MEALS.map((meal) => {
    const ms = served.filter((m) => m.meal === meal);
    const yes = ms.reduce((s, m) => s + m.yes, 0);
    const asked = ms.reduce((s, m) => s + m.yes + m.no + m.notVoted, 0);
    return { meal, yes, posted: ms.length, rate: asked ? yes / asked : 0 };
  });
  const maxYes = Math.max(1, ...byMeal.map((m) => m.yes));
  const favourite = [...byMeal].sort((a, b) => b.yes - a.yes)[0]!;

  // How many customers answer at all.
  const answered = served.reduce((s, m) => s + m.yes + m.no, 0);
  const asked = served.reduce((s, m) => s + m.yes + m.no + m.notVoted, 0);
  const answerRate = asked ? Math.round((answered / asked) * 100) : 0;

  // Busiest weekday: average yes answers per meal day.
  const perWeekday = [1, 2, 3, 4, 5].map((wd) => {
    const ds = sofar.filter((d) => weekday(d.date) === wd && d.meals.length > 0);
    const yes = ds.reduce((s, d) => s + d.meals.reduce((t, m) => t + m.yes, 0), 0);
    return { wd, avg: ds.length ? yes / ds.length : 0, days: ds.length };
  });
  const maxAvg = Math.max(0.0001, ...perWeekday.map((w) => w.avg));
  const busiest = [...perWeekday].sort((a, b) => b.avg - a.avg)[0]!;

  // Best single day and the dishes made most.
  const bestDay = [...sofar]
    .map((d) => ({ date: d.date, yes: d.meals.reduce((s, m) => s + m.yes, 0) }))
    .sort((a, b) => b.yes - a.yes)[0]!;
  const dishTotals = new Map<string, { name: string; pricing: MonthDay['meals'][number]['counts'][number]['pricing']; total: number }>();
  for (const m of served) {
    for (const c of m.counts) {
      const prev = dishTotals.get(c.name);
      dishTotals.set(c.name, { ...c, total: (prev?.total ?? 0) + c.total });
    }
  }
  const topDishes = [...dishTotals.values()].filter((d) => d.total > 0).sort((a, b) => b.total - a.total).slice(0, 5);
  const maxDish = Math.max(1, ...topDishes.map((d) => d.total));

  // Days still to post this month.
  const unposted = mealDays.filter((d) => d.date > today && d.meals.length < MEALS.length).length;

  return (
    <div className="insights">
      <div className="stat-tiles">
        <div className="stat-tile">
          <span className="stat-label">Earned so far</span>
          <span className="stat-value">{rupees(revenue)}</span>
          <span className="stat-sub">{mealsTaken} meals · {eaters} customers</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Heading for</span>
          <span className="stat-value">{rupees(projected)}</span>
          <span className="stat-sub">at this pace over {mealDays.length} meal days</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Answer rate</span>
          <span className="stat-value">{answerRate}%</span>
          <span className="stat-sub">{asked - answered} answers missed</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Avg per customer</span>
          <span className="stat-value">{rupees(eaters ? Math.round(revenue / eaters) : 0)}</span>
          <span className="stat-sub">{eaters ? (mealsTaken / eaters).toFixed(1) : 0} meals each</span>
        </div>
      </div>

      <div className="insight-block">
        <h3>
          Most loved meal: {MEAL_ICON[favourite.meal]} {MEAL_LABEL[favourite.meal]}
        </h3>
        {byMeal.map((m) => (
          <div key={m.meal} className="hbar" title={`${MEAL_LABEL[m.meal]}: ${m.yes} yes over ${m.posted} days (${Math.round(m.rate * 100)}% said yes)`}>
            <span className="hbar-label">
              {MEAL_ICON[m.meal]} {MEAL_LABEL[m.meal]}
            </span>
            <span className="hbar-track">
              <span className="hbar-fill" style={{ width: `${(m.yes / maxYes) * 100}%` }} />
            </span>
            <span className="hbar-value">{m.yes} yes · {Math.round(m.rate * 100)}%</span>
          </div>
        ))}
      </div>

      <div className="insight-block">
        <h3>Busiest day: {WEEKDAY[busiest.wd]}</h3>
        <div className="week-bars">
          {perWeekday.map((w) => (
            <div
              key={w.wd}
              className={`week-bar ${w.wd === busiest.wd ? 'top' : ''}`}
              title={`${WEEKDAY[w.wd]}: ${w.avg.toFixed(1)} yes per day on average (${w.days} days)`}
            >
              <span className="week-bar-value">{w.avg.toFixed(1)}</span>
              <span className="week-bar-col">
                <span style={{ height: `${(w.avg / maxAvg) * 100}%` }} />
              </span>
              <span className="week-bar-label">{WEEKDAY[w.wd]}</span>
            </div>
          ))}
        </div>
        <p className="muted small">Average yes answers per meal day. Best single day: {shortDate(bestDay.date)} with {bestDay.yes} meals.</p>
      </div>

      {topDishes.length > 0 && (
        <div className="insight-block">
          <h3>Dishes made most</h3>
          {topDishes.map((d) => (
            <div key={d.name} className="hbar" title={countLabel(d, d.total)}>
              <span className="hbar-label">{d.name}</span>
              <span className="hbar-track">
                <span className="hbar-fill" style={{ width: `${(d.total / maxDish) * 100}%` }} />
              </span>
              <span className="hbar-value">{countLabel(d, d.total).slice(d.name.length + 1)}</span>
            </div>
          ))}
        </div>
      )}

      <p className="insight-tip">
        {answerRate < 80
          ? `💡 ${100 - answerRate}% of answers are missing — try the Send reminder button on the Votes tab before 10 PM.`
          : unposted > 0
            ? `💡 ${unposted} upcoming meal day${unposted === 1 ? '' : 's'} this month still ${unposted === 1 ? 'needs' : 'need'} menus.`
            : '💡 Great month so far — customers are answering and every meal day is planned.'}
      </p>
    </div>
  );
}
