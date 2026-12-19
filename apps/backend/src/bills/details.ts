import { BillLine } from '../dishes/rules';
import { byMealOrder, MealType } from '../entities';

export interface BillMeal {
  meal: MealType;
  /** Summary of the dishes, e.g. "Dosa, Vada, Chutney" */
  items: string;
  /** What this meal cost the customer: sum of the lines */
  price: number;
  /** One line per dish: per-piece dishes show count × unit price */
  lines: BillLine[];
}

export interface BillDay {
  date: string;
  total: number;
  meals: BillMeal[];
}

export interface BillDetails {
  month: string;
  meals: number;
  amount: number;
  days: BillDay[];
}

/** Groups the meals a customer said yes to into days, oldest first, breakfast first within a day. */
export function groupBillDays(rows: Array<BillMeal & { date: string }>): BillDay[] {
  const byDate = new Map<string, BillMeal[]>();
  for (const { date, ...meal } of rows) {
    byDate.set(date, [...(byDate.get(date) ?? []), meal]);
  }
  return [...byDate.keys()].sort().map((date) => {
    const meals = byDate.get(date)!.sort(byMealOrder);
    return { date, total: meals.reduce((sum, m) => sum + m.price, 0), meals };
  });
}
