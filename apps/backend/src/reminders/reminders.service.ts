import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { BillsService } from '../bills/bills.service';
import { addDays, APP_TIME_ZONE, isLastDayOfMonth, isWeekend, parseTime, zonedParts } from '../common/time';
import { MealType, Menu, User, UserRole } from '../entities';
import { MenusService } from '../menus/menus.service';
import { NotificationsService } from '../notifications/notifications.service';
import { customersMissingAVote, deadlineText, finalCountMessage, MEAL_LABEL, voteReminderMessage } from './messages';

const EVENING_MEALS = [MealType.Breakfast, MealType.Lunch];
const DINNER = [MealType.Dinner];

/**
 * Runs every minute and does whatever is due at that time (IST).
 * Dinner, for today:
 * - ADMIN_DINNER_REMINDER_TIME (16:30): remind admins if today's dinner is not posted (weekdays only)
 * - CUSTOMER_DINNER_REMINDER_TIME (17:30): remind customers who have not answered today's dinner
 * - DINNER_CUTOFF_TIME (18:00): dinner voting closes; send admins its final count
 * Breakfast and lunch, for tomorrow:
 * - ADMIN_REMINDER_TIME (18:05): remind admins if neither is posted for tomorrow (weekdays only)
 * - CUSTOMER_REMINDER_TIME (21:00): remind customers who have not answered them
 * - VOTE_CUTOFF_TIME (22:00): voting closes; send admins the final count
 * And BILL_PUBLISH_TIME (18:00) on the last day of the month: publish bills.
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
      const { evening, dinner } = this.menus.cutoffs;
      if (time === this.setting('ADMIN_DINNER_REMINDER_TIME', '16:30')) await this.remindAdminToPost(date, DINNER);
      if (time === this.setting('CUSTOMER_DINNER_REMINDER_TIME', '17:30')) await this.remindCustomersToVote(date, DINNER);
      if (time === dinner) await this.sendFinalCount(date, DINNER);
      if (time === this.setting('ADMIN_REMINDER_TIME', '18:05')) await this.remindAdminToPost(tomorrow, EVENING_MEALS);
      if (time === this.setting('CUSTOMER_REMINDER_TIME', '21:00')) await this.remindCustomersToVote(tomorrow, EVENING_MEALS);
      if (time === evening) await this.sendFinalCount(tomorrow, EVENING_MEALS);
      if (time === this.setting('BILL_PUBLISH_TIME', '18:00') && isLastDayOfMonth(date)) await this.publishBills(month);
    } catch (error) {
      this.logger.error(`Reminder run failed: ${String(error)}`);
    }
  }

  private async adminIds(): Promise<string[]> {
    const admins = await this.users.find({ where: { role: UserRole.Admin, active: true } });
    return admins.map((a) => a.id);
  }

  /** Reminds admins when none of the given meals is posted for a weekday. */
  async remindAdminToPost(date: string, meals: MealType[]): Promise<void> {
    if (isWeekend(date)) return;
    const posted = await this.menus.findForDate(date);
    if (posted.some((m) => meals.includes(m.meal))) return;
    const today = zonedParts().date;
    const names = meals.map((m) => MEAL_LABEL[m].toLowerCase()).join(' or ');
    const title = meals.includes(MealType.Dinner) && date === today ? "Tonight's dinner is not posted" : "Tomorrow's menu is not posted";
    await this.notifications.notify(
      await this.adminIds(),
      title,
      `Customers cannot answer until you post ${names} for ${date}. Answers close at ${deadlineText(date, today, meals, this.menus.cutoffs)}.`,
    );
  }

  /**
   * Reminds active customers who have not answered a meal of the date that is still open (only the given
   * meals, when listed). Used at 5:30 PM for today's dinner, at 9 PM for tomorrow's breakfast and lunch,
   * and when the admin presses "Send reminder". Returns how many were reminded.
   */
  async remindCustomersToVote(date: string, only?: MealType[]): Promise<number> {
    const meals = (await this.menus.daySummary(date)).meals.filter(
      (m) => m.votingOpen && (!only || only.includes(m.menu.meal)),
    );
    if (meals.length === 0) return 0;
    const ids = customersMissingAVote(meals);
    const today = zonedParts().date;
    const deadline = deadlineText(date, today, meals.map((m) => m.menu.meal), this.menus.cutoffs);
    const { title, body } = voteReminderMessage(date, today, meals, deadline);
    await this.notifications.notify(ids, title, body);
    return ids.length;
  }

  /** Sends admins the final count for the given meals of a date, once per meal. */
  async sendFinalCount(date: string, only: MealType[]): Promise<void> {
    const meals = (await this.menus.daySummary(date)).meals.filter((m) => only.includes(m.menu.meal));
    if (meals.length === 0 || meals.every((m) => m.menu.finalCountSent)) return;
    const { title, body } = finalCountMessage(date, meals);
    await this.notifications.notify(await this.adminIds(), title, body);
    await this.menuRepo.update({ date, meal: In(only) }, { finalCountSent: true });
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
