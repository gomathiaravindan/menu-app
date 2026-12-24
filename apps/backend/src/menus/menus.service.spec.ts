import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { addDays, isWeekend, zonedParts } from '../common/time';
import { Dish, MealType, Menu, MenuItem, User, Vote, VoteCount } from '../entities';
import { MenusService } from './menus.service';

/** A repository that fails the test if the service reaches the database. */
const untouchable = <T extends object>(): Repository<T> =>
  new Proxy({} as Repository<T>, {
    get: (_target, prop) => () => {
      throw new Error(`database should not be reached (${String(prop)})`);
    },
  });

const service = () =>
  new MenusService(
    untouchable<Menu>(),
    untouchable<Vote>(),
    untouchable<User>(),
    new ConfigService({}),
    untouchable<Dish>(),
    untouchable<MenuItem>(),
    untouchable<VoteCount>(),
  );

/** The next date on or after today (IST) whose weekday matches. 0 = Sunday, 6 = Saturday. */
function next(weekday: number): string {
  let date = zonedParts().date;
  while (new Date(`${date}T00:00:00Z`).getUTCDay() !== weekday) date = addDays(date, 1);
  return date;
}

/** A repository answering findOne with a fixed row; anything else fails the test. */
const findsOne = <T extends object>(row: Partial<T>): Repository<T> =>
  new Proxy({} as Repository<T>, {
    get: (_target, prop) =>
      prop === 'findOne'
        ? async () => row
        : () => {
            throw new Error(`database should not be reached (${String(prop)})`);
          },
  });

describe('MenusService rules', () => {
  it('rejects posting a meal on a Saturday or Sunday', async () => {
    await expect(service().upsert(next(6), MealType.Lunch, ['x'])).rejects.toThrow('No meals on weekends');
    await expect(service().upsert(next(0), MealType.Dinner, ['x'])).rejects.toThrow('No meals on weekends');
  });

  it('rejects posting a meal for a past date', async () => {
    const yesterday = addDays(zonedParts().date, -1);
    await expect(service().upsert(yesterday, MealType.Breakfast, ['x'])).rejects.toThrow(BadRequestException);
  });

  it('rejects deleting a meal for a past date', async () => {
    const yesterday = addDays(zonedParts().date, -1);
    await expect(service().remove(yesterday, MealType.Lunch)).rejects.toThrow('Cannot delete a menu for a past date');
  });

  it('asks for at least one dish', async () => {
    await expect(service().upsert(addDays(next(2), 7), MealType.Lunch, [])).rejects.toThrow('Tick at least one dish');
  });

  it("refuses to post today's breakfast and lunch: they closed the night before", async () => {
    const today = zonedParts().date;
    if (isWeekend(today)) return;
    await expect(service().upsert(today, MealType.Breakfast, ['x'])).rejects.toThrow(
      `Breakfast for ${today} closed at 10:00 PM the night before`,
    );
    await expect(service().remove(today, MealType.Lunch)).rejects.toThrow('closed at 10:00 PM the night before');
  });

  it('lets dinner be posted a week ahead (reaches the dish check)', async () => {
    await expect(service().upsert(addDays(next(3), 7), MealType.Dinner, [])).rejects.toThrow('Tick at least one dish');
  });

  it('refuses a vote on a meal the customer is not subscribed to', async () => {
    const date = addDays(next(2), 7);
    const menus = new MenusService(
      findsOne<Menu>({ id: 'm1', date, meal: MealType.Breakfast }),
      untouchable<Vote>(),
      findsOne<User>({ id: 'u1', meals: [MealType.Lunch] }),
      new ConfigService({}),
      untouchable<Dish>(),
      untouchable<MenuItem>(),
      untouchable<VoteCount>(),
    );
    await expect(menus.vote('u1', 'm1', true)).rejects.toThrow('You are not subscribed to breakfast');
  });
});
