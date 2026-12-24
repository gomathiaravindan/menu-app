import { Body, Controller, Delete, Get, HttpCode, Param, Put, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';
import { Roles } from '../common/auth';
import { ParseDatePipe, ParseMealPipe, ParseMonthPipe } from '../common/pipes';
import { zonedParts } from '../common/time';
import { MEAL_ORDER, MealType, Menu, Pricing, UserRole } from '../entities';
import { MenusService } from './menus.service';

export class UpsertMenuDto {
  @ApiProperty({ type: [String], description: 'Ids of the dishes served at this meal (from /admin/dishes)' })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  dishIds: string[];
}

export class MenuDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: '2026-12-15' }) date: string;
  @ApiProperty({ enum: MealType }) meal: MealType;
  @ApiProperty() items: string;
  @ApiProperty() price: number;
}

class PersonDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

class YesPersonDto extends PersonDto {
  @ApiProperty({ description: 'menuItemId -> count, for counted dishes', example: { 'item-id': 3 } })
  counts: Record<string, number>;
  @ApiProperty({ description: 'Said yes but has not given every count' }) missing: boolean;
}

export class MenuItemDto {
  @ApiProperty() id: string;
  @ApiProperty({ type: String, nullable: true, description: 'The dish this was copied from' }) dishId: string | null;
  @ApiProperty() name: string;
  @ApiProperty({ enum: ['main', 'curry', 'side'] }) group: string;
  @ApiProperty() price: number;
  @ApiProperty({ enum: Pricing }) pricing: Pricing;
  @ApiProperty({ type: Number, nullable: true, description: 'Pieces in a set, for per_set dishes' }) setSize: number | null;
  @ApiProperty({ description: 'Needs an answer on yes: a count, or 1/0 for a yes/no side dish' }) countEnabled: boolean;
  @ApiProperty({ description: 'Lunch side dish answered yes (1) or no (0); no takes its price off' }) choice: boolean;
}

class ItemTotalDto extends MenuItemDto {
  @ApiProperty({ description: 'How many customers who said yes asked for' }) total: number;
}

class MealSummaryDto {
  @ApiProperty({ type: MenuDto }) menu: MenuDto;
  @ApiProperty() votingOpen: boolean;
  @ApiProperty({ example: '10:00 PM the night before' }) closesAt: string;
  @ApiProperty({ type: [ItemTotalDto] }) items: ItemTotalDto[];
  @ApiProperty({ type: [YesPersonDto] }) yes: YesPersonDto[];
  @ApiProperty({ type: [PersonDto] }) no: PersonDto[];
  @ApiProperty({ type: [PersonDto] }) notVoted: PersonDto[];
}

export class DaySummaryDto {
  @ApiProperty({ example: '2026-12-15' }) date: string;
  @ApiProperty() weekend: boolean;
  @ApiProperty({ description: 'True while any meal of the day is open' }) votingOpen: boolean;
  @ApiProperty({ example: { breakfast: false, lunch: false, dinner: true }, description: 'Per meal, posted or not' })
  mealsOpen: Record<MealType, boolean>;
  @ApiProperty({ type: [MealSummaryDto], description: 'Posted meals only, breakfast first' }) meals: MealSummaryDto[];
}

class CountTotalDto {
  @ApiProperty() name: string;
  @ApiProperty() total: number;
  @ApiProperty({ enum: Pricing }) pricing: Pricing;
}

class MonthMealDto {
  @ApiProperty({ enum: MealType }) meal: MealType;
  @ApiProperty() menuId: string;
  @ApiProperty() items: string;
  @ApiProperty() price: number;
  @ApiProperty() yes: number;
  @ApiProperty() no: number;
  @ApiProperty() notVoted: number;
  @ApiProperty({ type: [CountTotalDto] }) counts: CountTotalDto[];
}

export class MonthDayDto {
  @ApiProperty({ example: '2026-12-15' }) date: string;
  @ApiProperty() weekend: boolean;
  @ApiProperty({ type: [MonthMealDto] }) meals: MonthMealDto[];
}

export const toItemDto = ({ id, dishId, name, group, price, pricing, setSize, countEnabled, choice }: MenuItemDto): MenuItemDto => ({
  id,
  dishId,
  name,
  group,
  price,
  pricing,
  setSize: setSize ?? null,
  countEnabled,
  choice,
});

export const toMenuDto = ({ id, date, meal, items, price }: Menu): MenuDto => ({ id, date, meal, items, price });

const mealParam = { name: 'meal', enum: MEAL_ORDER };

@ApiTags('Admin: menus')
@ApiBearerAuth()
@Roles(UserRole.Admin)
@Controller('admin/menus')
export class MenusController {
  constructor(private readonly menus: MenusService) {}

  @Get('month')
  @ApiOperation({ summary: 'Every day of a month with each meal posted and its yes/no counts' })
  @ApiQuery({ name: 'month', required: false, example: '2026-12', description: 'Defaults to the current month' })
  @ApiOkResponse({ type: [MonthDayDto] })
  month(@Query('month', ParseMonthPipe) month?: string): Promise<MonthDayDto[]> {
    return this.menus.month(month ?? zonedParts().month);
  }

  @Put(':date/:meal')
  @ApiOperation({ summary: 'Post or update one meal for a weekday (YYYY-MM-DD, today or later) from ticked dishes' })
  @ApiParam(mealParam)
  @ApiOkResponse({ type: MenuDto })
  async upsert(
    @Param('date', ParseDatePipe) date: string,
    @Param('meal', ParseMealPipe) meal: MealType,
    @Body() dto: UpsertMenuDto,
  ): Promise<MenuDto> {
    return toMenuDto(await this.menus.upsert(date, meal, dto.dishIds));
  }

  @Delete(':date/:meal')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove one meal (also deletes its votes); today or later only' })
  @ApiParam(mealParam)
  @ApiNoContentResponse()
  remove(@Param('date', ParseDatePipe) date: string, @Param('meal', ParseMealPipe) meal: MealType): Promise<void> {
    return this.menus.remove(date, meal);
  }

  @Get(':date/votes')
  @ApiOperation({ summary: 'For each meal on a date: who said yes, no, or has not voted' })
  @ApiOkResponse({ type: DaySummaryDto })
  async votes(@Param('date', ParseDatePipe) date: string): Promise<DaySummaryDto> {
    const summary = await this.menus.daySummary(date);
    return { ...summary, meals: summary.meals.map((m) => ({ ...m, menu: toMenuDto(m.menu) })) };
  }
}
