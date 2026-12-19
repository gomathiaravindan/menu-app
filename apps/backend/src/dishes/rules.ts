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

const validCount = (n: unknown): boolean => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= MAX_COUNT;

/** Names of counted dishes that have no whole-number count from 0 to MAX_COUNT. */
export function missingCounts(
  items: Array<{ id: string; name: string; countEnabled: boolean }>,
  counts: Record<string, number>,
): string[] {
  return items.filter((i) => i.countEnabled && !validCount(counts[i.id])).map((i) => i.name);
}

/** What one customer pays for a meal they said yes to: the fixed part once, plus per-piece/per-set × count. */
export function mealCharge(
  fixedPrice: number,
  items: Array<{ id: string; pricing: Pricing; price: number }>,
  counts: Record<string, number>,
): number {
  return items
    .filter((i) => chargedByCount(i.pricing))
    .reduce((sum, i) => sum + i.price * (counts[i.id] ?? 0), fixedPrice);
}

export interface BillLine {
  name: string;
  /** null for fixed-price dishes */
  count: number | null;
  unitPrice: number;
  amount: number;
}

/** One bill line per dish of a meal the customer said yes to. */
export function billLines(
  items: Array<{ id: string; name: string; pricing: Pricing; price: number; setSize?: number | null }>,
  counts: Record<string, number>,
): BillLine[] {
  return items.map((i) => {
    if (chargedByCount(i.pricing)) {
      const count = counts[i.id] ?? 0;
      return { name: displayName(i), count, unitPrice: i.price, amount: i.price * count };
    }
    return { name: i.name, count: null, unitPrice: i.price, amount: i.price };
  });
}
