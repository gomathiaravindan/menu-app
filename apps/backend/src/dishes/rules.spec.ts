import { MealType } from '../entities';
import { billLines, chargedByCount, groupLabel, groupsFor, isSideChoice, mealCharge, missingCounts, Pricing, setRules, withAnswers } from './rules';

const dosa = { id: 'd', name: 'Dosa', pricing: Pricing.PerPiece, price: 15, countEnabled: true };
const vada = { id: 'v', name: 'Vada', pricing: Pricing.PerPiece, price: 10, countEnabled: true };
const sambar = { id: 's', name: 'Sambar', pricing: Pricing.Fixed, price: 20, countEnabled: false };
const poori = { id: 'p', name: 'Poori', pricing: Pricing.PerSet, price: 30, countEnabled: true, setSize: 2 };
const chutney = { id: 'c', name: 'Chutney', pricing: Pricing.Fixed, price: 0, countEnabled: true };

describe('dish rules', () => {
  it('gives each meal its groups', () => {
    expect(groupsFor(MealType.Breakfast)).toEqual(['main', 'side']);
    expect(groupsFor(MealType.Lunch)).toEqual(['main', 'curry', 'side']);
    expect(groupsFor(MealType.Dinner)).toEqual(['main', 'side']);
  });

  it('labels lunch main dishes as rice', () => {
    expect(groupLabel(MealType.Lunch, 'main')).toBe('Main dish (rice)');
    expect(groupLabel(MealType.Breakfast, 'main')).toBe('Main dish');
    expect(groupLabel(MealType.Lunch, 'curry')).toBe('Curry');
  });

  it('lists counted dishes without a whole number from 0 to 50', () => {
    const items = [dosa, vada, sambar, chutney];
    expect(missingCounts(items, { d: 3, v: 0, c: 1 })).toEqual([]);
    expect(missingCounts(items, { d: -1, v: 51, c: 2.5 })).toEqual(['Dosa', 'Vada', 'Chutney']);
    expect(missingCounts(items, {})).toEqual(['Dosa', 'Vada', 'Chutney']);
  });

  it('charges the fixed part once plus per-piece dishes times their count', () => {
    expect(mealCharge(20, [dosa, vada, sambar, chutney], { d: 3, v: 2, c: 1 })).toBe(20 + 45 + 20);
    expect(mealCharge(20, [dosa], {})).toBe(20);
  });

  it('writes bill lines: per piece with count, fixed once', () => {
    expect(billLines([dosa, sambar, chutney], { d: 3, c: 2 })).toEqual([
      { name: 'Dosa', count: 3, unitPrice: 15, amount: 45 },
      { name: 'Sambar', count: null, unitPrice: 20, amount: 20 },
      { name: 'Chutney', count: null, unitPrice: 0, amount: 0 },
    ]);
  });

  it('charges per-set dishes like per-piece ones: set price times the number of sets', () => {
    expect(chargedByCount(Pricing.PerSet)).toBe(true);
    expect(chargedByCount(Pricing.PerPiece)).toBe(true);
    expect(chargedByCount(Pricing.Fixed)).toBe(false);
    expect(mealCharge(20, [poori, sambar], { p: 2 })).toBe(20 + 60);
    expect(billLines([poori], { p: 2 })).toEqual([{ name: 'Poori (set of 2)', count: 2, unitPrice: 30, amount: 60 }]);
  });

  it('allows sets only on main dishes, with 2 to 10 pieces, and drops the set size otherwise', () => {
    expect(setRules({ group: 'main', pricing: Pricing.PerSet, setSize: 2 })).toEqual({ setSize: 2 });
    expect(setRules({ group: 'main', pricing: Pricing.PerSet, setSize: null })).toEqual({ setSize: 2 });
    expect(() => setRules({ group: 'side', pricing: Pricing.PerSet, setSize: 2 })).toThrow('Only main dishes');
    expect(() => setRules({ group: 'main', pricing: Pricing.PerSet, setSize: 1 })).toThrow('2 to 10');
    expect(() => setRules({ group: 'main', pricing: Pricing.PerSet, setSize: 11 })).toThrow('2 to 10');
    expect(setRules({ group: 'main', pricing: Pricing.PerPiece, setSize: 3 })).toEqual({ setSize: null });
  });

  describe('lunch side dishes asked yes or no', () => {
    const rice = { id: 'r', name: 'Rice', group: 'main' as const, pricing: Pricing.Fixed, price: 50, countEnabled: false };
    const appalam = { id: 'a', name: 'Appalam', group: 'side' as const, pricing: Pricing.Fixed, price: 20, countEnabled: false };

    it('asks only for lunch side dishes not charged by count', () => {
      expect(isSideChoice(MealType.Lunch, appalam)).toBe(true);
      expect(isSideChoice(MealType.Lunch, { group: 'side', pricing: Pricing.PerPiece })).toBe(false);
      expect(isSideChoice(MealType.Dinner, appalam)).toBe(false);
      expect(isSideChoice(MealType.Lunch, { group: 'curry', pricing: Pricing.Fixed })).toBe(false);
    });

    it('marks lunch side dishes as a required answer', () => {
      const [r, a] = withAnswers(MealType.Lunch, [rice, appalam]);
      expect(r).toMatchObject({ choice: false, countEnabled: false });
      expect(a).toMatchObject({ choice: true, countEnabled: true });
    });

    it('accepts only 0 or 1 for a side dish answer', () => {
      const items = withAnswers(MealType.Lunch, [appalam]);
      expect(missingCounts(items, { a: 2 })).toEqual(['Appalam']);
      expect(missingCounts(items, { a: 0 })).toEqual([]);
      expect(missingCounts(items, { a: 1 })).toEqual([]);
      expect(missingCounts(items, {})).toEqual(['Appalam']);
    });

    it('takes a declined side dish off the charge, and charges it when unanswered', () => {
      const items = withAnswers(MealType.Lunch, [rice, appalam]);
      expect(mealCharge(70, items, { a: 0 })).toBe(50);
      expect(mealCharge(70, items, { a: 1 })).toBe(70);
      expect(mealCharge(70, items, {})).toBe(70);
    });

    it('leaves a declined side dish off the bill', () => {
      const items = withAnswers(MealType.Lunch, [rice, appalam]);
      expect(billLines(items, { a: 0 }).map((l) => l.name)).toEqual(['Rice']);
      expect(billLines(items, { a: 1 }).map((l) => l.name)).toEqual(['Rice', 'Appalam']);
    });
  });
});
