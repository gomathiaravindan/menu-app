import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { monthRange } from '../common/time';
import { billLines, withAnswers } from '../dishes/rules';
import { Bill, MealType, MenuItem, Pricing, User, UserRole, VoteCount } from '../entities';
import { BillDetails, groupBillDays } from './details';

export interface BillLine {
  userId: string;
  name: string;
  phone: string;
  meals: number;
  amount: number;
}

export interface MonthBills {
  month: string;
  published: boolean;
  total: number;
  lines: BillLine[];
}

interface RawLine {
  userId: string;
  name: string;
  phone: string;
  meals: string;
  amount: string;
}

@Injectable()
export class BillsService {
  constructor(
    @InjectRepository(Bill) private readonly bills: Repository<Bill>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /** A bill is the price of every meal in the month that the customer voted yes for. */
  async compute(month: string): Promise<BillLine[]> {
    const { from, to } = monthRange(month);
    const rows = await this.users
      .createQueryBuilder('u')
      .leftJoin('votes', 'v', 'v."userId" = u.id AND v.yes = true')
      .leftJoin('menus', 'm', 'm.id = v."menuId" AND m.date BETWEEN :from AND :to', { from, to })
      .select('u.id', 'userId')
      .addSelect('u.name', 'name')
      .addSelect('u.phone', 'phone')
      .addSelect('COUNT(m.id)', 'meals')
      .addSelect('COALESCE(SUM(m.price), 0)', 'amount')
      .where('u.role = :role', { role: UserRole.Customer })
      .groupBy('u.id')
      .getRawMany<RawLine>();
    const perPiece = await this.perPieceTotals(from, to);
    const declined = await this.declinedSides(from, to);
    return rows
      .map((r) => ({
        userId: r.userId,
        name: r.name,
        phone: r.phone,
        meals: Number(r.meals),
        amount: Number(r.amount) + (perPiece.get(r.userId) ?? 0) - (declined.get(r.userId) ?? 0),
      }))
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  }

  /** Final bills once published, otherwise a live preview of the month so far. */
  async forMonth(month: string): Promise<MonthBills> {
    const published = await this.bills.find({ where: { month }, relations: { user: true } });
    const lines: BillLine[] =
      published.length > 0
        ? published
            .map((b) => ({
              userId: b.userId,
              name: b.user.name,
              phone: b.user.phone,
              meals: b.meals,
              amount: b.amount,
            }))
            .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))
        : (await this.compute(month)).filter((l) => l.meals > 0);
    return {
      month,
      published: published.length > 0,
      total: lines.reduce((sum, l) => sum + l.amount, 0),
      lines,
    };
  }

  async isPublished(month: string): Promise<boolean> {
    return this.bills.exists({ where: { month } });
  }

  /** Freezes the month's bills. Customers with no meals get no bill. Returns the bills created. */
  async publish(month: string): Promise<Bill[]> {
    const lines = (await this.compute(month)).filter((l) => l.meals > 0);
    if (lines.length === 0) {
      return [];
    }
    await this.bills.upsert(
      lines.map((l) => ({ userId: l.userId, month, meals: l.meals, amount: l.amount })),
      ['userId', 'month'],
    );
    return this.bills.find({ where: { month } });
  }

  /** userId -> rupees for per-piece and per-set dishes (price × count) on meals they said yes to in the range. */
  private async perPieceTotals(from: string, to: string): Promise<Map<string, number>> {
    const rows = await this.users.manager
      .createQueryBuilder()
      .select('vc."userId"', 'userId')
      .addSelect('SUM(mi.price * vc.count)', 'amount')
      .from('vote_counts', 'vc')
      .innerJoin('menu_items', 'mi', 'mi.id = vc."menuItemId"')
      .innerJoin('menus', 'm', 'm.id = mi."menuId"')
      .innerJoin('votes', 'v', 'v."menuId" = m.id AND v."userId" = vc."userId" AND v.yes = true')
      .where('mi.pricing IN (:...pricing)', { pricing: [Pricing.PerPiece, Pricing.PerSet] })
      .andWhere('m.date BETWEEN :from AND :to', { from, to })
      .groupBy('vc."userId"')
      .getRawMany<{ userId: string; amount: string }>();
    return new Map(rows.map((r) => [r.userId, Number(r.amount)]));
  }

  /**
   * userId -> rupees to take off for lunch side dishes the customer said no to (count 0) on lunches they
   * said yes to. The menu price includes every fixed dish; unanswered side dishes stay charged.
   */
  private async declinedSides(from: string, to: string): Promise<Map<string, number>> {
    const rows = await this.users.manager
      .createQueryBuilder()
      .select('vc."userId"', 'userId')
      .addSelect('SUM(mi.price)', 'amount')
      .from('vote_counts', 'vc')
      .innerJoin('menu_items', 'mi', 'mi.id = vc."menuItemId"')
      .innerJoin('menus', 'm', 'm.id = mi."menuId"')
      .innerJoin('votes', 'v', 'v."menuId" = m.id AND v."userId" = vc."userId" AND v.yes = true')
      .where('vc.count = 0')
      .andWhere('m.meal = :lunch', { lunch: MealType.Lunch })
      .andWhere(`mi."group" = 'side'`)
      .andWhere('mi.pricing NOT IN (:...counted)', { counted: [Pricing.PerPiece, Pricing.PerSet] })
      .andWhere('m.date BETWEEN :from AND :to', { from, to })
      .groupBy('vc."userId"')
      .getRawMany<{ userId: string; amount: string }>();
    return new Map(rows.map((r) => [r.userId, Number(r.amount)]));
  }

  /**
   * Day-by-day breakdown of one customer's meals in a month. Computed from votes, which always
   * matches a published bill: past meals cannot be edited or deleted and their voting is closed.
   */
  async details(userId: string, month: string): Promise<BillDetails> {
    const { from, to } = monthRange(month);
    const rows = await this.users.manager
      .createQueryBuilder()
      .select('m.id', 'menuId')
      .addSelect(`to_char(m.date, 'YYYY-MM-DD')`, 'date')
      .addSelect('m.meal', 'meal')
      .addSelect('m.items', 'items')
      .addSelect('m.price', 'price')
      .from('votes', 'v')
      .innerJoin('menus', 'm', 'm.id = v."menuId"')
      .where('v."userId" = :userId AND v.yes = true', { userId })
      .andWhere('m.date BETWEEN :from AND :to', { from, to })
      .getRawMany<{ menuId: string; date: string; meal: MealType; items: string; price: string | number }>();
    const menuIds = rows.map((r) => r.menuId);
    const items = menuIds.length
      ? await this.users.manager.find(MenuItem, { where: { menuId: In(menuIds) }, order: { position: 'ASC' } })
      : [];
    const counts = items.length
      ? await this.users.manager.find(VoteCount, { where: { userId, menuItemId: In(items.map((i) => i.id)) } })
      : [];
    const countOf = Object.fromEntries(counts.map((c) => [c.menuItemId, c.count]));
    const days = groupBillDays(
      rows.map((r) => {
        const mine = items.filter((i) => i.menuId === r.menuId);
        // Menus posted before dishes existed have no items: one fixed line at their stored price.
        const lines = mine.length
          ? billLines(withAnswers(r.meal, mine), countOf)
          : [{ name: r.items, count: null, unitPrice: Number(r.price), amount: Number(r.price) }];
        return {
          date: r.date,
          meal: r.meal,
          items: r.items,
          price: lines.reduce((sum, l) => sum + l.amount, 0),
          lines,
        };
      }),
    );
    return {
      month,
      meals: days.reduce((n, d) => n + d.meals.length, 0),
      amount: days.reduce((sum, d) => sum + d.total, 0),
      days,
    };
  }

  forCustomer(userId: string): Promise<Bill[]> {
    return this.bills.find({ where: { userId }, order: { month: 'DESC' } });
  }
}
