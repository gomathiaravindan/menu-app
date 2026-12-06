import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BillsService } from '../bills/bills.service';
import { addDays, APP_TIME_ZONE, formatTime, isLastDayOfMonth, parseTime, zonedParts } from '../common/time';
import { Menu, User, UserRole } from '../entities';
import { MenusService } from '../menus/menus.service';
import { NotificationsService } from '../notifications/notifications.service';

/**
 * Runs every minute and does whatever is due at that time (IST). Menus are for the next day:
 * - ADMIN_REMINDER_TIME (18:05): remind admins if tomorrow's menu is not posted
 * - CUSTOMER_REMINDER_TIME (21:00): remind customers who have not marked yes/no for tomorrow
 * - VOTE_CUTOFF_TIME (22:00): voting closes; send admins the final count for tomorrow
 * - BILL_PUBLISH_TIME (18:00) on the last day of the month: publish bills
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

  @Cron('* * * * *', { timeZone: APP_TIME_ZONE })
  async everyMinute(): Promise<void> {
    await this.runDue(new Date());
  }

  private setting(key: string, fallback: string): string {
    return parseTime(this.config.get<string>(key), fallback);
  }

  async runDue(now: Date): Promise<void> {
    const { date, month, time } = zonedParts(now);
    const tomorrow = addDays(date, 1);
    try {
      if (time === this.setting('ADMIN_REMINDER_TIME', '18:05')) await this.remindAdminToPost(tomorrow);
      if (time === this.setting('CUSTOMER_REMINDER_TIME', '21:00')) await this.remindCustomersToVote(tomorrow);
      if (time === this.menus.cutoffTime) await this.sendFinalCount(tomorrow);
      if (time === this.setting('BILL_PUBLISH_TIME', '18:00') && isLastDayOfMonth(date)) await this.publishBills(month);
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
      "Tomorrow's menu is not posted",
      `Customers cannot vote until you post the menu for ${date}. Voting closes at ${formatTime(this.menus.cutoffTime)} tonight.`,
    );
  }

  async remindCustomersToVote(date: string): Promise<void> {
    const menu = await this.menus.findByDate(date);
    if (!menu) return;
    const { notVoted } = await this.menus.voteSummary(date);
    await this.notifications.notify(
      notVoted.map((c) => c.id),
      'Are you eating tomorrow?',
      `Tomorrow's menu: ${menu.items}. Mark yes or no before ${formatTime(this.menus.cutoffTime)} tonight.`,
    );
  }

  async sendFinalCount(date: string): Promise<void> {
    const menu = await this.menus.findByDate(date);
    if (!menu || menu.finalCountSent) return;
    const { yes, no, notVoted } = await this.menus.voteSummary(date);
    await this.notifications.notify(
      await this.adminIds(),
      `Final count for ${date}: ${yes.length} meals`,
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
