import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, MoreThanOrEqual, Repository } from 'typeorm';
import { addDays, formatTime, isVotingOpen, isWeekend, monthRange, parseTime, zonedParts } from '../common/time';
import { groupsFor, missingCounts } from '../dishes/rules';
import { subscribes } from '../subscriptions/rules';
import { byMealOrder, Dish, MEAL_ORDER, MealType, Menu, MenuItem, Pricing, User, UserRole, Vote, VoteCount } from '../entities';

export type Person = Pick<User, 'id' | 'name'>;

/** A dish on a posted meal, with how many customers who said yes asked for (counted dishes). */
export interface ItemTotal {
  id: string;
  dishId: string | null;
  name: string;
  group: MenuItem['group'];
  price: number;
  pricing: Pricing;
  setSize: number | null;
  countEnabled: boolean;
  total: number;
}

export interface YesPerson extends Person {
  /** menuItemId -> count, for counted dishes */
  counts: Record<string, number>;
  /** Said yes but has not given a count for every counted dish (e.g. one added later). */
  missing: boolean;
}

export interface MealSummary {
  menu: Menu;
  items: ItemTotal[];
  yes: YesPerson[];
  no: Person[];
  notVoted: Person[];
}

export interface DaySummary {
  date: string;
  weekend: boolean;
  votingOpen: boolean;
  meals: MealSummary[];
}

export interface MonthMeal {
  meal: MealType;
  menuId: string;
  items: string;
  price: number;
  yes: number;
  no: number;
  notVoted: number;
  /** Totals of counted dishes, e.g. Dosa 46 */
  counts: Array<{ name: string; pricing: Pricing; total: number }>;
}

export interface MonthDay {
  date: string;
  weekend: boolean;
  meals: MonthMeal[];
}

export interface MyMeal {
  menu: Menu;
  items: MenuItem[];
  myVote: boolean | null;
  myCounts: Record<string, number>;
}

export interface MyDay {
  date: string;
  votingOpen: boolean;
  meals: MyMeal[];
}

export interface MyVote extends MyMeal {
  votingOpen: boolean;
}

/** How many upcoming days with meals the customer app shows. */
const UPCOMING_DAYS = 5;

const byPosition = (a: MenuItem, b: MenuItem) => a.position - b.position;

@Injectable()
export class MenusService {
  constructor(
    @InjectRepository(Menu) private readonly menus: Repository<Menu>,
    @InjectRepository(Vote) private readonly votes: Repository<Vote>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly config: ConfigService,
    @InjectRepository(Dish) private readonly dishes: Repository<Dish>,
    @InjectRepository(MenuItem) private readonly itemRepo: Repository<MenuItem>,
    @InjectRepository(VoteCount) private readonly countRepo: Repository<VoteCount>,
  ) {}

  /** Voting for a day's meals closes at this time (HH:MM, IST) the evening before. */
  get cutoffTime(): string {
    return parseTime(this.config.get<string>('VOTE_CUTOFF_TIME'), '22:00');
  }

  /**
   * Posts or updates one meal from ticked dishes. Dishes still ticked keep their row (and customers'
   * counts); unticked ones are removed; new ones are copied in with today's price.
   * Past dates and weekends are refused.
   */
  async upsert(date: string, meal: MealType, dishIds: string[]): Promise<Menu> {
    if (date < zonedParts().date) {
      throw new BadRequestException('Cannot post a menu for a past date');
    }
    if (isWeekend(date)) {
      throw new BadRequestException('No meals on weekends');
    }
    const wanted = [...new Set(dishIds)];
    if (wanted.length === 0) {
      throw new BadRequestException('Tick at least one dish');
    }
    const dishes = await this.dishes.find({ where: { id: In(wanted), meal, active: true } });
    if (dishes.length !== wanted.length) {
      throw new BadRequestException(`Some dishes are hidden or not part of ${meal}`);
    }
    const groupRank = (d: Dish) => groupsFor(meal).indexOf(d.group);
    dishes.sort((a, b) => groupRank(a) - groupRank(b) || a.name.localeCompare(b.name));

    const menu = (await this.menus.findOne({ where: { date, meal } })) ?? this.menus.create({ date, meal });
    menu.items = dishes.map((d) => d.name).join(', ');
    const saved = await this.menus.save({ ...menu, price: menu.price ?? 0 });

    const existing = await this.itemRepo.find({ where: { menuId: saved.id } });
    const keep = new Map(existing.filter((i) => i.dishId && wanted.includes(i.dishId)).map((i) => [i.dishId!, i]));
    const remove = existing.filter((i) => !i.dishId || !wanted.includes(i.dishId));
    if (remove.length) await this.itemRepo.delete({ id: In(remove.map((i) => i.id)) });

    const rows = dishes.map((d, position) => {
      const kept = keep.get(d.id);
      return kept
        ? { ...kept, position }
        : this.itemRepo.create({
            menuId: saved.id,
            dishId: d.id,
            group: d.group,
            name: d.name,
            price: d.price,
            pricing: d.pricing,
            setSize: d.setSize,
            countEnabled: d.countEnabled,
            position,
          });
    });
    const items = await this.itemRepo.save(rows);
    saved.price = items.filter((i) => i.pricing === Pricing.Fixed).reduce((sum, i) => sum + i.price, 0);
    saved.items = items.sort(byPosition).map((i) => i.name).join(', ');
    return this.menus.save(saved);
  }

  /** Deletes one meal (and its dishes, votes and counts). Past meals are kept so bills never change. */
  async remove(date: string, meal: MealType): Promise<void> {
    if (date < zonedParts().date) {
      throw new BadRequestException('Cannot delete a menu for a past date');
    }
    const result = await this.menus.delete({ date, meal });
    if (!result.affected) {
      throw new NotFoundException('No menu for that meal');
    }
  }

  /** A date's posted meals, breakfast first. */
  async findForDate(date: string): Promise<Menu[]> {
    return (await this.menus.find({ where: { date } })).sort(byMealOrder);
  }

  private activeCustomers(): Promise<User[]> {
    return this.users.find({ where: { role: UserRole.Customer, active: true }, order: { name: 'ASC' } });
  }

  /** Dishes of the given meals, grouped by menu id, in posted order. */
  private async itemsByMenu(menuIds: string[]): Promise<Map<string, MenuItem[]>> {
    const rows = menuIds.length ? await this.itemRepo.find({ where: { menuId: In(menuIds) } }) : [];
    const map = new Map<string, MenuItem[]>();
    for (const row of rows.sort(byPosition)) map.set(row.menuId, [...(map.get(row.menuId) ?? []), row]);
    return map;
  }

  /** userId -> (menuItemId -> count) for the given dishes. */
  private async countsByUser(itemIds: string[], userId?: string): Promise<Map<string, Record<string, number>>> {
    const where = userId ? { menuItemId: In(itemIds), userId } : { menuItemId: In(itemIds) };
    const rows = itemIds.length ? await this.countRepo.find({ where }) : [];
    const map = new Map<string, Record<string, number>>();
    for (const r of rows) map.set(r.userId, { ...(map.get(r.userId) ?? {}), [r.menuItemId]: r.count });
    return map;
  }

  /** For each meal posted on a date: its dishes with totals, and who said yes (with counts), no, or nothing. */
  async daySummary(date: string): Promise<DaySummary> {
    const [menus, customers] = await Promise.all([this.findForDate(date), this.activeCustomers()]);
    const menuIds = menus.map((m) => m.id);
    const [votes, itemsBy] = await Promise.all([
      menuIds.length ? this.votes.find({ where: { menuId: In(menuIds) } }) : Promise.resolve([]),
      this.itemsByMenu(menuIds),
    ]);
    const allItems = [...itemsBy.values()].flat();
    const counts = await this.countsByUser(allItems.map((i) => i.id));
    const pick = (u: User): Person => ({ id: u.id, name: u.name });
    return {
      date,
      weekend: isWeekend(date),
      votingOpen: isVotingOpen(date, this.cutoffTime),
      meals: menus.map((menu) => {
        const items = itemsBy.get(menu.id) ?? [];
        const byUser = new Map(votes.filter((v) => v.menuId === menu.id).map((v) => [v.userId, v.yes]));
        // Subscribers of this meal, plus anyone who answered before unsubscribing (a closed day they are billed for).
        const people = customers.filter((c) => subscribes(c, menu.meal) || byUser.has(c.id));
        const yes = people
          .filter((c) => byUser.get(c.id) === true)
          .map((c) => {
            const mine = counts.get(c.id) ?? {};
            const own = Object.fromEntries(items.filter((i) => i.id in mine).map((i) => [i.id, mine[i.id]]));
            return { ...pick(c), counts: own, missing: missingCounts(items, own).length > 0 };
          });
        return {
          menu,
          items: items.map((i) => ({
            id: i.id,
            dishId: i.dishId,
            name: i.name,
            group: i.group,
            price: i.price,
            pricing: i.pricing,
            setSize: i.setSize,
            countEnabled: i.countEnabled,
            total: yes.reduce((sum, p) => sum + (p.counts[i.id] ?? 0), 0),
          })),
          yes,
          no: people.filter((c) => byUser.get(c.id) === false).map(pick),
          notVoted: people.filter((c) => !byUser.has(c.id)).map(pick),
        };
      }),
    };
  }

  /** Every calendar day of a month with each posted meal, its yes/no counts and counted dish totals. */
  async month(month: string): Promise<MonthDay[]> {
    const { from, to } = monthRange(month);
    const [menus, customers] = await Promise.all([
      this.menus.find({ where: { date: Between(from, to) } }),
      this.activeCustomers(),
    ]);
    const active = new Set(customers.map((c) => c.id));
    const menuIds = menus.map((m) => m.id);
    const [votes, itemsBy] = await Promise.all([
      menuIds.length ? this.votes.find({ where: { menuId: In(menuIds) } }) : Promise.resolve([]),
      this.itemsByMenu(menuIds),
    ]);
    const counted = [...itemsBy.values()].flat().filter((i) => i.countEnabled);
    const countsBy = await this.countsByUser(counted.map((i) => i.id));
    const days: MonthDay[] = [];
    for (let date = from; date <= to; date = addDays(date, 1)) {
      const meals = menus
        .filter((m) => m.date === date)
        .sort(byMealOrder)
        .map((m) => {
          const mine = votes.filter((v) => v.menuId === m.id && active.has(v.userId));
          const yesIds = mine.filter((v) => v.yes).map((v) => v.userId);
          const totals = (itemsBy.get(m.id) ?? [])
            .filter((i) => i.countEnabled)
            .map((i) => ({ name: i.name, pricing: i.pricing, total: yesIds.reduce((s, u) => s + (countsBy.get(u)?.[i.id] ?? 0), 0) }));
          return {
            meal: m.meal,
            menuId: m.id,
            items: m.items,
            price: m.price,
            yes: yesIds.length,
            no: mine.length - yesIds.length,
            notVoted: customers.filter((c) => subscribes(c, m.meal) && !mine.some((v) => v.userId === c.id)).length,
            counts: totals,
          };
        });
      days.push({ date, weekend: isWeekend(date), meals });
    }
    return days;
  }

  /** Today's and the next few days' meals with the customer's own answers and counts. */
  async upcomingFor(userId: string): Promise<MyDay[]> {
    const user = await this.users.findOne({ where: { id: userId } });
    const meals = user?.meals ?? [];
    // Only the meals this customer subscribes to; days with none of them are left out.
    const menus = meals.length
      ? await this.menus.find({
          where: { date: MoreThanOrEqual(zonedParts().date), meal: In(meals) },
          order: { date: 'ASC' },
          take: UPCOMING_DAYS * MEAL_ORDER.length,
        })
      : [];
    const dates = [...new Set(menus.map((m) => m.date))].slice(0, UPCOMING_DAYS);
    const shown = menus.filter((m) => dates.includes(m.date));
    const ids = shown.map((m) => m.id);
    const [votes, itemsBy] = await Promise.all([
      ids.length ? this.votes.find({ where: { userId, menuId: In(ids) } }) : Promise.resolve([]),
      this.itemsByMenu(ids),
    ]);
    const counts = (await this.countsByUser([...itemsBy.values()].flat().map((i) => i.id), userId)).get(userId) ?? {};
    const byMenu = new Map(votes.map((v) => [v.menuId, v.yes]));
    return dates.map((date) => ({
      date,
      votingOpen: isVotingOpen(date, this.cutoffTime),
      meals: shown
        .filter((m) => m.date === date)
        .sort(byMealOrder)
        .map((menu) => this.myMeal(menu, itemsBy.get(menu.id) ?? [], byMenu.get(menu.id) ?? null, counts)),
    }));
  }

  private myMeal(menu: Menu, items: MenuItem[], myVote: boolean | null, counts: Record<string, number>): MyMeal {
    const myCounts = Object.fromEntries(items.filter((i) => i.id in counts).map((i) => [i.id, counts[i.id]]));
    return { menu, items, myVote, myCounts };
  }

  /**
   * Yes or no for one meal. Yes needs a count (0–50) for every counted dish; No clears the counts.
   */
  async vote(userId: string, menuId: string, yes: boolean, counts: Record<string, number> = {}): Promise<MyVote> {
    const menu = await this.menus.findOne({ where: { id: menuId } });
    if (!menu) {
      throw new NotFoundException('Menu not found');
    }
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user || !subscribes(user, menu.meal)) {
      throw new ForbiddenException(`You are not subscribed to ${menu.meal}`);
    }
    if (!isVotingOpen(menu.date, this.cutoffTime)) {
      throw new BadRequestException(`Voting for this meal closed at ${formatTime(this.cutoffTime)} the night before`);
    }
    const items = (await this.itemsByMenu([menu.id])).get(menu.id) ?? [];
    const counted = items.filter((i) => i.countEnabled);
    if (yes) {
      const missing = missingCounts(items, counts);
      if (missing.length) {
        throw new BadRequestException(`Please enter how many you want for: ${missing.join(', ')}`);
      }
    }
    await this.votes.upsert({ menuId, userId, yes }, ['menuId', 'userId']);
    if (counted.length) {
      if (yes) {
        await this.countRepo.upsert(
          counted.map((i) => ({ menuItemId: i.id, userId, count: counts[i.id] })),
          ['menuItemId', 'userId'],
        );
      } else {
        await this.countRepo.delete({ userId, menuItemId: In(counted.map((i) => i.id)) });
      }
    }
    const mine = yes ? Object.fromEntries(counted.map((i) => [i.id, counts[i.id]])) : {};
    return { ...this.myMeal(menu, items, yes, mine), votingOpen: true };
  }
}
