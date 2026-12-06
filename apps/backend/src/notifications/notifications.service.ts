import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Notification, User } from '../entities';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(Notification) private readonly notifications: Repository<Notification>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /** Stores an in-app reminder for each user and sends a push where a device is registered. */
  async notify(userIds: string[], title: string, body: string): Promise<void> {
    if (userIds.length === 0) {
      return;
    }
    await this.notifications.save(userIds.map((userId) => this.notifications.create({ userId, title, body })));
    const withTokens = await this.users
      .createQueryBuilder('u')
      .addSelect('u.pushToken')
      .where({ id: In(userIds) })
      .andWhere('u.pushToken IS NOT NULL')
      .getMany();
    const messages = withTokens.map((u) => ({ to: u.pushToken, title, body, sound: 'default' }));
    if (messages.length === 0) {
      return;
    }
    try {
      await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messages),
      });
    } catch (error) {
      this.logger.warn(`Push send failed: ${String(error)}`);
    }
  }

  list(userId: string): Promise<Notification[]> {
    return this.notifications.find({ where: { userId }, order: { createdAt: 'DESC' }, take: 50 });
  }

  async markRead(userId: string, id: string): Promise<void> {
    const result = await this.notifications.update({ id, userId }, { read: true });
    if (!result.affected) {
      throw new NotFoundException('Reminder not found');
    }
  }

  async setPushToken(userId: string, pushToken: string | null): Promise<void> {
    await this.users.update({ id: userId }, { pushToken });
  }
}
