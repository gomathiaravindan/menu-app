import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BillsService } from '../bills/bills.service';
import { addDays, APP_TIME_ZONE, formatTime, isLastDayOfMonth, isWeekend, parseTime, zonedParts } from '../common/time';
import { Menu, User, UserRole } from '../entities';
import { MenusService } from '../menus/menus.service';
import { NotificationsService } from '../notifications/notifications.service';
import { customersMissingAVote, finalCountMessage, voteReminderMessage } from './messages';

/**
 * Runs every minute and does whatever is due at that time (IST). Menus are for the next day:
 * - ADMIN_REMINDER_TIME (18:05): remind admins if no meal is posted for tomorrow (weekdays only)
 * - CUSTOMER_REMINDER_TIME (21:00): remind customers who have not answered every meal posted for tomorrow
 * - VOTE_CUTOFF_TIME (22:00): voting closes; send admins the final count for each of tomorrow's meals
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
    if (isWeekend(date)) return;
    if ((await this.menus.findForDate(date)).length > 0) return;
    await this.notifications.notify(
      await this.adminIds(),
      "Tomorrow's menu is not posted",
      `Customers cannot vote until you post breakfast, lunch or dinner for ${date}. Voting closes at ${formatTime(this.menus.cutoffTime)} tonight.`,
    );
  }

  /**
   * Reminds active customers who have not answered every meal posted for a date.
   * Used at 9 PM for tomorrow, and when the admin presses "Send reminder". Returns how many were reminded.
   */
  async remindCustomersToVote(date: string): Promise<number> {
    const { meals } = await this.menus.daySummary(date);
    if (meals.length === 0) return 0;
    const ids = customersMissingAVote(meals);
    const tomorrow = addDays(zonedParts().date, 1);
    const { title, body } = voteReminderMessage(date, tomorrow, meals, formatTime(this.menus.cutoffTime));
    await this.notifications.notify(ids, title, body);
    return ids.length;
  }

  async sendFinalCount(date: string): Promise<void> {
    const { meals } = await this.menus.daySummary(date);
    if (meals.length === 0 || meals.every((m) => m.menu.finalCountSent)) return;
    const { title, body } = finalCountMessage(date, meals);
    await this.notifications.notify(await this.adminIds(), title, body);
    await this.menuRepo.update({ date }, { finalCountSent: true });
  }

  async publishBills(month: string): Promise<void> {
    if (await this.bills.isPublished(month)) return;
    const created = await this.bills.publish(month);
    for (const bill of created) {
      await this.notifications.notify(
        [bill.userId],
        `Your bill for ${month} is ready`,
        `${bill.meals} meals, ₹${bill.amount} in total. Thank you for eating with us this month!`,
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
