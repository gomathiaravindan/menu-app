import { MealType } from '../entities';
import { normalizeMeals, subscribes } from './rules';

describe('subscription rules', () => {
  it('keeps meals in breakfast, lunch, dinner order without duplicates', () => {
    expect(normalizeMeals(['dinner', 'lunch', 'lunch'])).toEqual([MealType.Lunch, MealType.Dinner]);
    expect(normalizeMeals(['lunch', 'breakfast', 'dinner'])).toEqual([MealType.Breakfast, MealType.Lunch, MealType.Dinner]);
  });

  it('needs at least one meal', () => {
    expect(() => normalizeMeals([])).toThrow('Choose at least one meal');
  });

  it('refuses unknown meals', () => {
    expect(() => normalizeMeals(['lunch', 'snacks'])).toThrow('Unknown meal: snacks');
  });

  it('tells whether a customer takes a meal', () => {
    expect(subscribes({ meals: [MealType.Lunch] }, MealType.Lunch)).toBe(true);
    expect(subscribes({ meals: [MealType.Lunch] }, MealType.Breakfast)).toBe(false);
  });
});
