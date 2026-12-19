import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { AdminBillsController } from './bills/admin-bills.controller';
import { BillsService } from './bills/bills.service';
import { AuthGuard } from './common/auth';
import { CustomersController } from './customers/customers.controller';
import { Bill, Dish, Menu, MenuItem, Notification, User, Vote, VoteCount } from './entities';
import { MeController } from './me/me.controller';
import { MenusController } from './menus/menus.controller';
import { SubscriptionsService } from './subscriptions/subscriptions.service';
import { MenusService } from './menus/menus.service';
import { NotificationsController } from './notifications/notifications.controller';
import { NotificationsService } from './notifications/notifications.service';
import { RemindersService } from './reminders/reminders.service';
import { AdminRemindersController } from './reminders/admin-reminders.controller';
import { DishesController } from './dishes/dishes.controller';
import { DishesService } from './dishes/dishes.service';

const entities = [Bill, Dish, Menu, MenuItem, Notification, User, Vote, VoteCount];

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.getOrThrow<string>('DATABASE_URL'),
        entities,
        synchronize: config.get<string>('DB_SYNC') === 'true',
      }),
    }),
    TypeOrmModule.forFeature(entities),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '30d' },
      }),
    }),
  ],
  controllers: [
    AuthController,
    CustomersController,
    MenusController,
    AdminBillsController,
    MeController,
    NotificationsController,
    AdminRemindersController,
    DishesController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    AuthService,
    MenusService,
    SubscriptionsService,
    BillsService,
    NotificationsService,
    RemindersService,
    DishesService,
  ],
})
export class AppModule {}
