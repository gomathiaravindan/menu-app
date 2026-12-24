import { DishGroup, MealType, Pricing } from '../entities';

export { Pricing };
export type { DishGroup };

const GROUPS: Record<MealType, DishGroup[]> = {
  [MealType.Breakfast]: ['main', 'side'],
  [MealType.Lunch]: ['main', 'curry', 'side'],
  [MealType.Dinner]: ['main', 'side'],
};

/** The dish groups a meal is made of, in display order. */
export function groupsFor(meal: MealType): DishGroup[] {
  return GROUPS[meal];
}

export function groupLabel(meal: MealType, group: DishGroup): string {
  if (group === 'main') return meal === MealType.Lunch ? 'Main dish (rice)' : 'Main dish';
  return group === 'curry' ? 'Curry' : 'Side dish';
}

export const MAX_COUNT = 50;
export const MIN_SET_SIZE = 2;
export const MAX_SET_SIZE = 10;

/** Per-piece and per-set dishes are charged price × the count the customer enters. */
export function chargedByCount(pricing: Pricing): boolean {
  return pricing === Pricing.PerPiece || pricing === Pricing.PerSet;
}

/**
 * Sets are for main dishes only and hold 2 to 10 pieces (2 when not given).
 * Other pricing keeps no set size. Throws a message the admin can read.
 */
export function setRules(d: { group: DishGroup; pricing: Pricing; setSize?: number | null }): { setSize: number | null } {
  if (d.pricing !== Pricing.PerSet) return { setSize: null };
  if (d.group !== 'main') throw new Error('Only main dishes can be sold as a set');
  const size = d.setSize ?? MIN_SET_SIZE;
  if (!Number.isInteger(size) || size < MIN_SET_SIZE || size > MAX_SET_SIZE) {
    throw new Error(`A set holds ${MIN_SET_SIZE} to ${MAX_SET_SIZE} pieces`);
  }
  return { setSize: size };
}

/** "Poori (set of 2)" for per-set dishes, else the plain name. */
export function displayName(i: { name: string; pricing: Pricing; setSize?: number | null }): string {
  return i.pricing === Pricing.PerSet && i.setSize ? `${i.name} (set of ${i.setSize})` : i.name;
}

/** Lunch side dishes that are not charged by count are asked yes (1) or no (0) instead of a count. */
export function isSideChoice(meal: MealType, item: { group: DishGroup; pricing: Pricing }): boolean {
  return meal === MealType.Lunch && item.group === 'side' && !chargedByCount(item.pricing);
}

/** Marks a meal's yes/no side dishes (choice) and makes them a required answer like a count. */
export function withAnswers<T extends { group: DishGroup; pricing: Pricing; countEnabled: boolean }>(
  meal: MealType,
  items: T[],
): Array<T & { choice: boolean }> {
  return items.map((i) => {
    const choice = isSideChoice(meal, i);
    return { ...i, choice, countEnabled: i.countEnabled || choice };
  });
}

const validCount = (n: unknown, max: number): boolean => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;

/** Names of counted dishes without a whole-number count from 0 to MAX_COUNT (0 or 1 for a yes/no side dish). */
export function missingCounts(
  items: Array<{ id: string; name: string; countEnabled: boolean; choice?: boolean }>,
  counts: Record<string, number>,
): string[] {
  return items.filter((i) => i.countEnabled && !validCount(counts[i.id], i.choice ? 1 : MAX_COUNT)).map((i) => i.name);
}

/** A yes/no side dish the customer explicitly said no to. Unanswered counts as yes, so old bills never change. */
const declined = (i: { id: string; choice?: boolean }, counts: Record<string, number>): boolean =>
  i.choice === true && counts[i.id] === 0;

/**
 * What one customer pays for a meal they said yes to: the fixed part once, plus per-piece/per-set × count,
 * less any yes/no side dish they said no to.
 */
export function mealCharge(
  fixedPrice: number,
  items: Array<{ id: string; pricing: Pricing; price: number; choice?: boolean }>,
  counts: Record<string, number>,
): number {
  return items.reduce((sum, i) => {
    if (chargedByCount(i.pricing)) return sum + i.price * (counts[i.id] ?? 0);
    return declined(i, counts) ? sum - i.price : sum;
  }, fixedPrice);
}

export interface BillLine {
  name: string;
  /** null for fixed-price dishes */
  count: number | null;
  unitPrice: number;
  amount: number;
}

/** One bill line per dish of a meal the customer said yes to; declined side dishes are left out. */
export function billLines(
  items: Array<{ id: string; name: string; pricing: Pricing; price: number; setSize?: number | null; choice?: boolean }>,
  counts: Record<string, number>,
): BillLine[] {
  return items.filter((i) => !declined(i, counts)).map((i) => {
    if (chargedByCount(i.pricing)) {
      const count = counts[i.id] ?? 0;
      return { name: displayName(i), count, unitPrice: i.price, amount: i.price * count };
    }
    return { name: i.name, count: null, unitPrice: i.price, amount: i.price };
  });
}
