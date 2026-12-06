import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { monthRange } from '../common/time';
import { Bill, User, UserRole } from '../entities';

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

  /** A bill is the price of every menu in the month that the customer voted yes for. */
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
    return rows
      .map((r) => ({
        userId: r.userId,
        name: r.name,
        phone: r.phone,
        meals: Number(r.meals),
        amount: Number(r.amount),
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

  forCustomer(userId: string): Promise<Bill[]> {
    return this.bills.find({ where: { userId }, order: { month: 'DESC' } });
  }
}
