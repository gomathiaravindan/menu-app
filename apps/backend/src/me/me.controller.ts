import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsBoolean, IsIn, IsObject, IsOptional } from 'class-validator';
import { BillDetailsDto } from '../bills/bill-details.dto';
import { BillsService } from '../bills/bills.service';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { ParseMonthPipe } from '../common/pipes';
import { MEAL_ORDER, MealType, User, UserRole } from '../entities';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { MenuDto, MenuItemDto, toItemDto, toMenuDto } from '../menus/menus.controller';
import { MenusService } from '../menus/menus.service';

export class VoteDto {
  @ApiProperty({ description: 'true = I will eat, false = skip' })
  @IsBoolean()
  yes: boolean;

  @ApiPropertyOptional({
    description: 'menuItemId -> how many (0–50). Required for every counted dish when yes is true.',
    example: { 'menu-item-id': 3 },
  })
  @IsOptional()
  @IsObject()
  counts?: Record<string, number>;
}


class MyMealDto {
  @ApiProperty({ type: MenuDto }) menu: MenuDto;
  @ApiProperty({ type: [MenuItemDto], description: 'Dishes in this meal; counted ones need a number on yes' })
  items: MenuItemDto[];
  @ApiPropertyOptional({ type: Boolean, nullable: true, description: 'null if not voted yet' }) myVote: boolean | null;
  @ApiProperty({ description: 'menuItemId -> my count (1/0 for a yes/no side dish)', example: { 'menu-item-id': 3 } })
  myCounts: Record<string, number>;
  @ApiProperty() votingOpen: boolean;
  @ApiProperty({ example: '6:00 PM on the day' }) closesAt: string;
}

export class MyVoteDto extends MyMealDto {}

export class MyDayDto {
  @ApiProperty({ example: '2026-12-15' }) date: string;
  @ApiProperty({ description: 'True while any meal of the day is open' }) votingOpen: boolean;
  @ApiProperty({ type: [MyMealDto], description: 'Posted meals, breakfast first' }) meals: MyMealDto[];
}

export class MyBillDto {
  @ApiProperty({ example: '2026-11' }) month: string;
  @ApiProperty() meals: number;
  @ApiProperty({ description: 'Amount in rupees' }) amount: number;
  @ApiProperty() publishedAt: Date;
}

export class ProfileDto {
  @ApiProperty() name: string;
  @ApiProperty({ example: '9876543210' }) phone: string;
  @ApiProperty({ description: 'When the kitchen added this customer' }) memberSince: Date;
  @ApiProperty({ enum: MealType, isArray: true, description: 'Meals I subscribe to (shown to me)' }) meals: MealType[];
}

export class MealsDto {
  @ApiProperty({ enum: MealType, isArray: true, example: ['lunch', 'dinner'] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Choose at least one meal' })
  @IsIn(MEAL_ORDER, { each: true })
  meals: MealType[];
}

@ApiTags('Customer')
@ApiBearerAuth()
@Roles(UserRole.Customer)
@Controller('me')
export class MeController {
  constructor(
    private readonly menus: MenusService,
    private readonly bills: BillsService,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  @Put('meals')
  @ApiOperation({
    summary: 'Choose the meals I subscribe to',
    description: 'Dropping a meal removes my answers for it on days still open for voting.',
  })
  @ApiOkResponse({ type: MealsDto })
  async setMeals(@CurrentUser() user: AuthUser, @Body() dto: MealsDto): Promise<MealsDto> {
    return { meals: await this.subscriptions.set(user.id, dto.meals) };
  }

  @Get('profile')
  @ApiOperation({ summary: 'My name, phone number and when I joined' })
  @ApiOkResponse({ type: ProfileDto })
  async profile(@CurrentUser() user: AuthUser): Promise<ProfileDto> {
    const me = await this.users.findOne({ where: { id: user.id } });
    if (!me) throw new NotFoundException('Account not found');
    return { name: me.name, phone: me.phone, memberSince: me.createdAt, meals: me.meals };
  }

  @Get('menus')
  @ApiOperation({ summary: "Today's and the next few days' meals with my yes/no for each" })
  @ApiOkResponse({ type: [MyDayDto] })
  async menusList(@CurrentUser() user: AuthUser): Promise<MyDayDto[]> {
    const days = await this.menus.upcomingFor(user.id);
    return days.map((d) => ({
      ...d,
      meals: d.meals.map((m) => ({ ...m, menu: toMenuDto(m.menu), items: m.items.map(toItemDto) })),
    }));
  }

  @Put('menus/:menuId/vote')
  @ApiOperation({ summary: 'Mark yes or no for one meal (until 10 PM the night before)' })
  @ApiOkResponse({ type: MyVoteDto })
  @ApiBadRequestResponse({ description: 'Voting has closed for this menu' })
  async vote(
    @CurrentUser() user: AuthUser,
    @Param('menuId', ParseUUIDPipe) menuId: string,
    @Body() dto: VoteDto,
  ): Promise<MyVoteDto> {
    const result = await this.menus.vote(user.id, menuId, dto.yes, dto.counts ?? {});
    return { ...result, menu: toMenuDto(result.menu), items: result.items.map(toItemDto) };
  }

  @Get('bills')
  @ApiOperation({ summary: 'My monthly bills (each appears on the last day of the month at 6 PM IST)' })
  @ApiOkResponse({ type: [MyBillDto] })
  async myBills(@CurrentUser() user: AuthUser): Promise<MyBillDto[]> {
    const rows = await this.bills.forCustomer(user.id);
    return rows.map(({ month, meals, amount, publishedAt }) => ({ month, meals, amount, publishedAt }));
  }

  @Get('bills/:month/details')
  @ApiOperation({ summary: 'My bill for a month, day by day: each meal I said yes to and its price' })
  @ApiOkResponse({ type: BillDetailsDto })
  billDetails(@CurrentUser() user: AuthUser, @Param('month', ParseMonthPipe) month: string): Promise<BillDetailsDto> {
    return this.bills.details(user.id, month);
  }
}
