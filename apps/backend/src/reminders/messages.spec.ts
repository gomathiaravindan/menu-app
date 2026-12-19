import { MealType, Menu, Pricing } from '../entities';
import { MealSummary } from '../menus/menus.service';
import { customersMissingAVote, finalCountMessage, voteReminderMessage } from './messages';

const person = (id: string) => ({ id, name: id.toUpperCase() });
const yesPerson = (id: string, missing = false) => ({ ...person(id), counts: {}, missing });
const meal = (
  m: MealType,
  yes: string[],
  no: string[],
  notVoted: string[],
  extra: Partial<Pick<MealSummary, 'items' | 'yes'>> = {},
): MealSummary => ({
  menu: { meal: m, items: `${m} items` } as Menu,
  items: [],
  yes: yes.map((id) => yesPerson(id)),
  no: no.map(person),
  notVoted: notVoted.map(person),
  ...extra,
});
const item = (name: string, total: number, countEnabled = true) =>
  ({ id: name, name, group: 'main', price: 10, pricing: Pricing.PerPiece, countEnabled, total }) as MealSummary['items'][number];

describe('reminder messages', () => {
  it('reminds a customer who has not answered every posted meal, once', () => {
    const ids = customersMissingAVote([
      meal(MealType.Breakfast, ['a'], ['b'], ['c']),
      meal(MealType.Dinner, ['a', 'c'], [], ['b']),
    ]);
    expect(ids.sort()).toEqual(['b', 'c']);
  });

  it('reminds nobody when every posted meal is answered', () => {
    expect(customersMissingAVote([meal(MealType.Lunch, ['a'], ['b'], [])])).toEqual([]);
  });

  it('writes one line per meal in the final count, total in the title', () => {
    const msg = finalCountMessage('2026-12-15', [
      meal(MealType.Breakfast, ['a', 'b'], ['c'], []),
      meal(MealType.Lunch, ['a'], [], ['b', 'c']),
    ]);
    expect(msg.title).toBe('Final count for 2026-12-15: 3 meals');
    expect(msg.body).toBe('Breakfast: 2 yes (A, B)\nLunch: 1 yes (A)');
  });

  it('says nobody when a meal has no yes votes', () => {
    expect(finalCountMessage('2026-12-15', [meal(MealType.Dinner, [], ['a'], [])]).body).toBe('Dinner: 0 yes (nobody)');
  });

  it('asks about tomorrow by name and lists each meal', () => {
    const msg = voteReminderMessage('2026-12-15', '2026-12-15', [meal(MealType.Breakfast, [], [], ['a']), meal(MealType.Lunch, [], [], ['a'])], '10:00 PM');
    expect(msg.title).toBe('Are you eating tomorrow?');
    expect(msg.body).toBe('Breakfast: breakfast items. Lunch: lunch items. Mark yes or no for each meal before 10:00 PM tonight.');
  });

  it('names the date when reminding about a later day', () => {
    const msg = voteReminderMessage('2026-12-17', '2026-12-15', [meal(MealType.Dinner, [], [], ['a'])], '10:00 PM');
    expect(msg.title).toBe('Are you eating on Thu 17 Dec?');
    expect(msg.body).toBe('Dinner: dinner items. Mark yes or no for each meal before 10:00 PM on Wed 16 Dec.');
  });

  it('reminds a customer who said yes but is missing a count', () => {
    const ids = customersMissingAVote([meal(MealType.Breakfast, [], [], [], { yes: [yesPerson('a', true), yesPerson('b')] })]);
    expect(ids).toEqual(['a']);
  });

  it('adds counted dish totals to the final count', () => {
    const msg = finalCountMessage('2026-12-15', [
      meal(MealType.Breakfast, ['a', 'b'], [], [], { items: [item('Dosa', 6), item('Vada', 2), item('Chutney', 0, false)] }),
    ]);
    expect(msg.body).toBe('Breakfast: 2 yes (A, B) · Dosa 6, Vada 2');
  });
});
