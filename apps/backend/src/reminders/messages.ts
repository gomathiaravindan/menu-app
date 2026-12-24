import { addDays, formatTime, VoteCutoffs } from '../common/time';
import { MealType } from '../entities';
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

/** The final count to admins (10 PM for breakfast and lunch, 6 PM for dinner): total meals in the title, one line per meal in the body. */
export function finalCountMessage(date: string, meals: MealSummary[]): { title: string; body: string } {
  const total = meals.reduce((sum, m) => sum + m.yes.length, 0);
  const lines = meals.map((m) => {
    const counted = m.items
      .filter((i) => i.countEnabled)
      .map((i) =>
        i.choice
          ? `${i.name} ${i.total} of ${m.yes.length}`
          : `${i.name} ${i.total}${i.pricing === 'per_set' ? (i.total === 1 ? ' set' : ' sets') : ''}`,
      );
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

/**
 * When the given meals of a date close, in words: "6:00 PM today", "10:00 PM tonight",
 * "10:00 PM on Wed 16 Dec", or both cutoffs when dinner is mixed with breakfast or lunch.
 */
export function deadlineText(date: string, today: string, meals: MealType[], cutoffs: VoteCutoffs): string {
  const dinner = formatTime(cutoffs.dinner);
  const evening = formatTime(cutoffs.evening);
  const others = meals.some((m) => m !== MealType.Dinner);
  if (!others) return date === today ? `${dinner} today` : `${dinner} on ${shortDate(date)}`;
  const eve = addDays(date, -1);
  const main = eve === today ? `${evening} tonight` : `${evening} on ${shortDate(eve)}`;
  return meals.includes(MealType.Dinner) ? `${main} (dinner: ${dinner} on the day)` : main;
}

/** Reminder to customers who have not answered: today, tomorrow, or the date for a later day. */
export function voteReminderMessage(
  date: string,
  today: string,
  meals: MealSummary[],
  deadline: string,
): { title: string; body: string } {
  const list = meals.map((m) => `${MEAL_LABEL[m.menu.meal]}: ${m.menu.items}`).join('. ');
  const when = date === today ? 'today' : date === addDays(today, 1) ? 'tomorrow' : `on ${shortDate(date)}`;
  return {
    title: `Are you eating ${when}?`,
    body: `${list}. Mark yes or no for each meal before ${deadline}.`,
  };
}
