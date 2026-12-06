import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BillsService } from '../bills/bills.service';
import { numberSetting } from '../common/config';
import { APP_TIME_ZONE, isLastDayOfMonth, zonedParts } from '../common/time';
import { Menu, User, UserRole } from '../entities';
import { MenusService } from '../menus/menus.service';
import { NotificationsService } from '../notifications/notifications.service';

/**
 * Runs once an hour (IST) and does whatever is due at that hour:
 * - ADMIN_REMINDER_HOUR: remind admins if today's menu is not posted
 * - CUSTOMER_REMINDER_HOUR: remind customers who have not marked yes/no today
 * - VOTE_CUTOFF_HOUR: send admins the final count to prepare food
 * - BILL_PUBLISH_HOUR on the last day of the month: publish bills
 */
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly menus: MenusService,
    private readonly bills: BillsService,
    private readonly notifications: NotificationsService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Menu) private readonly menuRepo: Repository<Menu>,
  ) {}

  @Cron('0 * * * *', { timeZone: APP_TIME_ZONE })
  async hourly(): Promise<void> {
    await this.runDue(new Date());
  }

  async runDue(now: Date): Promise<void> {
    const { date, month, hour } = zonedParts(now);
    const setting = (key: string, fallback: number): number => numberSetting(this.config, key, fallback);
    try {
      if (hour === setting('ADMIN_REMINDER_HOUR', 8)) await this.remindAdminToPost(date);
      if (hour === setting('CUSTOMER_REMINDER_HOUR', 9)) await this.remindCustomersToVote(date);
      if (hour === this.menus.cutoffHour) await this.sendFinalCount(date);
      if (hour === setting('BILL_PUBLISH_HOUR', 18) && isLastDayOfMonth(date)) await this.publishBills(month);
    } catch (error) {
      this.logger.error(`Reminder run failed: ${String(error)}`);
    }
  }

  private async adminIds(): Promise<string[]> {
    const admins = await this.users.find({ where: { role: UserRole.Admin, active: true } });
    return admins.map((a) => a.id);
  }

  async remindAdminToPost(date: string): Promise<void> {
    if (await this.menus.findByDate(date)) return;
    await this.notifications.notify(
      await this.adminIds(),
      "Today's menu is not posted",
      `Customers cannot vote until you post the menu for ${date}. Voting closes at ${this.menus.cutoffHour}:00.`,
    );
  }

  async remindCustomersToVote(date: string): Promise<void> {
    const menu = await this.menus.findByDate(date);
    if (!menu) return;
    const { notVoted } = await this.menus.voteSummary(date);
    await this.notifications.notify(
      notVoted.map((c) => c.id),
      'Are you eating today?',
      `Today's menu: ${menu.items}. Mark yes or no before ${this.menus.cutoffHour}:00.`,
    );
  }

  async sendFinalCount(date: string): Promise<void> {
    const menu = await this.menus.findByDate(date);
    if (!menu || menu.finalCountSent) return;
    const { yes, no, notVoted } = await this.menus.voteSummary(date);
    await this.notifications.notify(
      await this.adminIds(),
      `Final count: ${yes.length} meals today`,
      `${yes.length} yes, ${no.length} no, ${notVoted.length} did not vote. Yes: ${yes.map((p) => p.name).join(', ') || 'nobody'}.`,
    );
    await this.menuRepo.update({ id: menu.id }, { finalCountSent: true });
  }

  async publishBills(month: string): Promise<void> {
    if (await this.bills.isPublished(month)) return;
    const created = await this.bills.publish(month);
    for (const bill of created) {
      await this.notifications.notify(
        [bill.userId],
        `Your bill for ${month} is ready`,
        `${bill.meals} meals, ₹${bill.amount}.`,
      );
    }
    await this.notifications.notify(
      await this.adminIds(),
      `Bills for ${month} published`,
      `${created.length} bills, ₹${created.reduce((s, b) => s + b.amount, 0)} in total.`,
    );
    this.logger.log(`Published ${created.length} bills for ${month}`);
  }
}
