import { MealType } from '../entities';
import { groupBillDays } from './details';

describe('bill breakdown', () => {
  it('groups yes meals by date, breakfast first, with day totals', () => {
    const days = groupBillDays([
      { date: '2026-12-02', meal: MealType.Dinner, items: 'Dosa', price: 60, lines: [] },
      { date: '2026-12-01', meal: MealType.Lunch, items: 'Rice', price: 80, lines: [] },
      { date: '2026-12-01', meal: MealType.Breakfast, items: 'Idli', price: 40, lines: [] },
    ]);
    expect(days).toEqual([
      {
        date: '2026-12-01',
        total: 120,
        meals: [
          { meal: MealType.Breakfast, items: 'Idli', price: 40, lines: [] },
          { meal: MealType.Lunch, items: 'Rice', price: 80, lines: [] },
        ],
      },
      { date: '2026-12-02', total: 60, meals: [{ meal: MealType.Dinner, items: 'Dosa', price: 60, lines: [] }] },
    ]);
  });

  it('returns no days when the customer said yes to nothing', () => {
    expect(groupBillDays([])).toEqual([]);
  });
});
