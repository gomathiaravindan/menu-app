import { MealSummary } from '../menus/menus.service';

export const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' } as const;

/**
 * Customers who have not answered at least one posted meal, or said yes but are missing a count
 * (e.g. a counted dish was added after they answered). Each listed once.
 */
export function customersMissingAVote(meals: MealSummary[]): string[] {
  return [
    ...new Set(meals.flatMap((m) => [...m.notVoted.map((p) => p.id), ...m.yes.filter((p) => p.missing).map((p) => p.id)])),
  ];
}

/** The 10 PM message to admins: total meals in the title, one line per meal in the body. */
export function finalCountMessage(date: string, meals: MealSummary[]): { title: string; body: string } {
  const total = meals.reduce((sum, m) => sum + m.yes.length, 0);
  const lines = meals.map((m) => {
    const counted = m.items
      .filter((i) => i.countEnabled)
      .map((i) => `${i.name} ${i.total}${i.pricing === 'per_set' ? (i.total === 1 ? ' set' : ' sets') : ''}`);
    const who = `${MEAL_LABEL[m.menu.meal]}: ${m.yes.length} yes (${m.yes.map((p) => p.name).join(', ') || 'nobody'})`;
    return counted.length ? `${who} · ${counted.join(', ')}` : who;
  });
  return { title: `Final count for ${date}: ${total} meals`, body: lines.join('\n') };
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-17" -> "Thu 17 Dec" */
export function shortDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** Reminder to customers who have not answered: tomorrow's wording, or the date for a later day. */
export function voteReminderMessage(
  date: string,
  tomorrow: string,
  meals: MealSummary[],
  cutoff: string,
): { title: string; body: string } {
  const list = meals.map((m) => `${MEAL_LABEL[m.menu.meal]}: ${m.menu.items}`).join('. ');
  const isTomorrow = date === tomorrow;
  const evening = new Date(`${date}T00:00:00Z`);
  evening.setUTCDate(evening.getUTCDate() - 1);
  const deadline = isTomorrow ? `${cutoff} tonight` : `${cutoff} on ${shortDate(evening.toISOString().slice(0, 10))}`;
  return {
    title: isTomorrow ? 'Are you eating tomorrow?' : `Are you eating on ${shortDate(date)}?`,
    body: `${list}. Mark yes or no for each meal before ${deadline}.`,
  };
}
