import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, MoreThanOrEqual, Repository } from 'typeorm';
import { numberSetting } from '../common/config';
import { formatTime, isVotingOpen, parseTime, zonedParts } from '../common/time';
import { Menu, User, UserRole, Vote } from '../entities';

export interface VoteSummary {
  menu: Menu;
  votingOpen: boolean;
  yes: Array<Pick<User, 'id' | 'name'>>;
  no: Array<Pick<User, 'id' | 'name'>>;
  notVoted: Array<Pick<User, 'id' | 'name'>>;
}

export interface MyMenu {
  menu: Menu;
  votingOpen: boolean;
  myVote: boolean | null;
}

@Injectable()
export class MenusService {
  constructor(
    @InjectRepository(Menu) private readonly menus: Repository<Menu>,
    @InjectRepository(Vote) private readonly votes: Repository<Vote>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly config: ConfigService,
  ) {}

  /** Voting for a day's menu closes at this time (HH:MM, IST) the evening before. */
  get cutoffTime(): string {
    return parseTime(this.config.get<string>('VOTE_CUTOFF_TIME'), '22:00');
  }

  get defaultPrice(): number {
    return numberSetting(this.config, 'DEFAULT_MEAL_PRICE', 100);
  }

  /** Creates or replaces the menu for a date. Past dates cannot be changed. */
  async upsert(date: string, items: string, price: number | undefined): Promise<Menu> {
    if (date < zonedParts().date) {
      throw new BadRequestException('Cannot post a menu for a past date');
    }
    const existing = await this.menus.findOne({ where: { date } });
    const menu = existing ?? this.menus.create({ date });
    menu.items = items;
    menu.price = price ?? existing?.price ?? this.defaultPrice;
    return this.menus.save(menu);
  }

  async remove(date: string): Promise<void> {
    const result = await this.menus.delete({ date });
    if (!result.affected) {
      throw new NotFoundException('No menu for that date');
    }
  }

  list(from: string, to: string): Promise<Menu[]> {
    return this.menus.find({ where: { date: Between(from, to) }, order: { date: 'ASC' } });
  }

  findByDate(date: string): Promise<Menu | null> {
    return this.menus.findOne({ where: { date } });
  }

  async voteSummary(date: string): Promise<VoteSummary> {
    const menu = await this.findByDate(date);
    if (!menu) {
      throw new NotFoundException('No menu for that date');
    }
    const [customers, votes] = await Promise.all([
      this.users.find({ where: { role: UserRole.Customer, active: true }, order: { name: 'ASC' } }),
      this.votes.find({ where: { menuId: menu.id } }),
    ]);
    const byUser = new Map(votes.map((v) => [v.userId, v.yes]));
    const pick = (u: User): Pick<User, 'id' | 'name'> => ({ id: u.id, name: u.name });
    return {
      menu,
      votingOpen: isVotingOpen(menu.date, this.cutoffTime),
      yes: customers.filter((c) => byUser.get(c.id) === true).map(pick),
      no: customers.filter((c) => byUser.get(c.id) === false).map(pick),
      notVoted: customers.filter((c) => !byUser.has(c.id)).map(pick),
    };
  }

  /** Today's and upcoming menus with the customer's own vote. */
  async upcomingFor(userId: string): Promise<MyMenu[]> {
    const menus = await this.menus.find({
      where: { date: MoreThanOrEqual(zonedParts().date) },
      order: { date: 'ASC' },
      take: 7,
    });
    const votes = await this.votes.find({ where: { userId } });
    const byMenu = new Map(votes.map((v) => [v.menuId, v.yes]));
    return menus.map((menu) => ({
      menu,
      votingOpen: isVotingOpen(menu.date, this.cutoffTime),
      myVote: byMenu.get(menu.id) ?? null,
    }));
  }

  async vote(userId: string, menuId: string, yes: boolean): Promise<MyMenu> {
    const menu = await this.menus.findOne({ where: { id: menuId } });
    if (!menu) {
      throw new NotFoundException('Menu not found');
    }
    if (!isVotingOpen(menu.date, this.cutoffTime)) {
      throw new BadRequestException(`Voting for this menu closed at ${formatTime(this.cutoffTime)} the night before`);
    }
    await this.votes.upsert({ menuId, userId, yes }, ['menuId', 'userId']);
    return { menu, votingOpen: true, myVote: yes };
  }
}
