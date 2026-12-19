import { MEAL_ORDER, MealType } from '../entities/menu.entity';

/** Every meal time, in display order. New customers take all of them. */
export const ALL_MEALS: MealType[] = [...MEAL_ORDER];

/** A customer's meal list: known meals only, no duplicates, breakfast-lunch-dinner order, at least one. */
export function normalizeMeals(meals: string[]): MealType[] {
  const unknown = meals.find((m) => !MEAL_ORDER.includes(m as MealType));
  if (unknown !== undefined) throw new Error(`Unknown meal: ${unknown}`);
  const chosen = MEAL_ORDER.filter((m) => meals.includes(m));
  if (chosen.length === 0) throw new Error('Choose at least one meal');
  return chosen;
}

/** Whether the customer has subscribed to this meal (and so sees it and answers it). */
export function subscribes(user: { meals: MealType[] }, meal: MealType): boolean {
  return user.meals.includes(meal);
}
