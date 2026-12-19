import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Dish, DishGroup, MEAL_ORDER, MealType, Pricing } from '../entities';
import { chargedByCount, groupsFor, setRules } from './rules';

export interface DishInput {
  meal: MealType;
  group: DishGroup;
  name: string;
  price: number;
  pricing: Pricing;
  /** Pieces in a set, for per-set main dishes (default 2) */
  setSize?: number | null;
  countEnabled: boolean;
}

@Injectable()
export class DishesService {
  constructor(@InjectRepository(Dish) private readonly dishes: Repository<Dish>) {}

  /** Every dish, hidden ones included, ordered by meal, group and name. */
  async list(): Promise<Dish[]> {
    const all = await this.dishes.find({ order: { name: 'ASC' } });
    const rank = (d: Dish) => MEAL_ORDER.indexOf(d.meal) * 10 + groupsFor(d.meal).indexOf(d.group);
    return all.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  }

  async create(input: DishInput): Promise<Dish> {
    return this.dishes.save(this.dishes.create(this.checked({ ...input, name: input.name.trim() })));
  }

  async update(id: string, changes: Partial<DishInput> & { active?: boolean }): Promise<Dish> {
    const dish = await this.dishes.findOne({ where: { id } });
    if (!dish) throw new NotFoundException('Dish not found');
    const next = { ...dish, ...changes, name: (changes.name ?? dish.name).trim() };
    return this.dishes.save({ ...next, ...this.checked(next) });
  }

  /** Checks the group belongs to the meal and the set rules; per-piece and per-set dishes always ask for a count. */
  private checked<T extends DishInput>(d: T): T {
    if (!groupsFor(d.meal).includes(d.group)) {
      throw new BadRequestException(`That group is not part of ${d.meal}`);
    }
    let set: { setSize: number | null };
    try {
      set = setRules(d);
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
    return { ...d, ...set, countEnabled: chargedByCount(d.pricing) ? true : d.countEnabled };
  }
}
