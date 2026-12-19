import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Dish, MealType, Pricing } from '../entities';
import { DishesService } from './dishes.service';

const saved: Partial<Dish>[] = [];
const repo = {
  create: (d: Partial<Dish>) => d,
  save: async (d: Partial<Dish>) => {
    saved.push(d);
    return d;
  },
} as unknown as Repository<Dish>;

describe('DishesService.create', () => {
  const service = new DishesService(repo);

  it('accepts a curry for lunch', async () => {
    await expect(
      service.create({ meal: MealType.Lunch, group: 'curry', name: 'Sambar', price: 20, pricing: Pricing.Fixed, countEnabled: false }),
    ).resolves.toMatchObject({ name: 'Sambar' });
  });

  it('refuses a curry for breakfast', async () => {
    await expect(
      service.create({ meal: MealType.Breakfast, group: 'curry', name: 'Kurma', price: 20, pricing: Pricing.Fixed, countEnabled: false }),
    ).rejects.toThrow(BadRequestException);
  });

  it('always asks for a count on per-piece dishes', async () => {
    const dish = await service.create({
      meal: MealType.Breakfast,
      group: 'main',
      name: 'Dosa',
      price: 15,
      pricing: Pricing.PerPiece,
      countEnabled: false,
    });
    expect(dish.countEnabled).toBe(true);
  });
});
