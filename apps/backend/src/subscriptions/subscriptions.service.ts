import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Repository } from 'typeorm';
import { isVotingOpen, zonedParts } from '../common/time';
import { MealType, Menu, MenuItem, User, UserRole, Vote, VoteCount } from '../entities';
import { MenusService } from '../menus/menus.service';
import { normalizeMeals } from './rules';

@Injectable()
export class SubscriptionsService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Menu) private readonly menus: Repository<Menu>,
    @InjectRepository(Vote) private readonly votes: Repository<Vote>,
    @InjectRepository(MenuItem) private readonly items: Repository<MenuItem>,
    @InjectRepository(VoteCount) private readonly counts: Repository<VoteCount>,
    private readonly menusService: MenusService,
  ) {}

  /**
   * Sets a customer's meals. Answers (and counts) for dropped meals are removed on days still open for
   * voting, so nobody is billed for a meal they no longer see; closed and past days are kept for bills.
   */
  async set(userId: string, meals: string[]): Promise<MealType[]> {
    let next: MealType[];
    try {
      next = normalizeMeals(meals);
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
    const user = await this.users.findOne({ where: { id: userId, role: UserRole.Customer } });
    if (!user) throw new NotFoundException('Customer not found');

    const dropped = user.meals.filter((m) => !next.includes(m));
    await this.users.update({ id: userId }, { meals: next });
    if (dropped.length) await this.clearOpenAnswers(userId, dropped);
    return next;
  }

  private async clearOpenAnswers(userId: string, meals: MealType[]): Promise<void> {
    const upcoming = await this.menus.find({ where: { meal: In(meals), date: MoreThanOrEqual(zonedParts().date) } });
    const open = upcoming.filter((m) => isVotingOpen(m.date, this.menusService.cutoffTime)).map((m) => m.id);
    if (open.length === 0) return;
    const itemIds = (await this.items.find({ where: { menuId: In(open) } })).map((i) => i.id);
    if (itemIds.length) await this.counts.delete({ userId, menuItemId: In(itemIds) });
    await this.votes.delete({ userId, menuId: In(open) });
  }
}
