import { Body, Controller, Delete, Get, HttpCode, Param, Put, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Roles } from '../common/auth';
import { ParseDatePipe } from '../common/pipes';
import { monthRange, zonedParts } from '../common/time';
import { UserRole } from '../entities';
import { MenusService } from './menus.service';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class UpsertMenuDto {
  @ApiProperty({ example: 'Rice, sambar, poriyal, curd', description: 'What is on the menu' })
  @IsString()
  @MinLength(1)
  items: string;

  @ApiPropertyOptional({
    example: 100,
    description: 'Price of one meal in rupees; defaults to the last price for this date, or DEFAULT_MEAL_PRICE',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  price?: number;
}

export class MenuDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: '2026-12-06' }) date: string;
  @ApiProperty() items: string;
  @ApiProperty() price: number;
}

class PersonDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

export class VoteSummaryDto {
  @ApiProperty({ type: MenuDto }) menu: MenuDto;
  @ApiProperty() votingOpen: boolean;
  @ApiProperty({ type: [PersonDto] }) yes: PersonDto[];
  @ApiProperty({ type: [PersonDto] }) no: PersonDto[];
  @ApiProperty({ type: [PersonDto] }) notVoted: PersonDto[];
}

export const toMenuDto = ({ id, date, items, price }: MenuDto): MenuDto => ({ id, date, items, price });

@ApiTags('Admin: menus')
@ApiBearerAuth()
@Roles(UserRole.Admin)
@Controller('admin/menus')
export class MenusController {
  constructor(private readonly menus: MenusService) {}

  @Get()
  @ApiOperation({ summary: 'List menus between two dates (defaults to the current month)' })
  @ApiQuery({ name: 'from', required: false, example: '2026-12-01' })
  @ApiQuery({ name: 'to', required: false, example: '2026-12-31' })
  @ApiOkResponse({ type: [MenuDto] })
  async list(@Query('from') from?: string, @Query('to') to?: string): Promise<MenuDto[]> {
    const month = zonedParts().month;
    const rows = await this.menus.list(
      from && DATE.test(from) ? from : `${month}-01`,
      to && DATE.test(to) ? to : monthRange(month).to,
    );
    return rows.map(toMenuDto);
  }

  @Put(':date')
  @ApiOperation({ summary: 'Post or update the menu for a date (YYYY-MM-DD, today or later)' })
  @ApiOkResponse({ type: MenuDto })
  async upsert(@Param('date', ParseDatePipe) date: string, @Body() dto: UpsertMenuDto): Promise<MenuDto> {
    return toMenuDto(await this.menus.upsert(date, dto.items, dto.price));
  }

  @Delete(':date')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete the menu for a date (also deletes its votes)' })
  @ApiNoContentResponse()
  remove(@Param('date', ParseDatePipe) date: string): Promise<void> {
    return this.menus.remove(date);
  }

  @Get(':date/votes')
  @ApiOperation({ summary: 'Vote count for a date: who said yes, no, or has not voted' })
  @ApiOkResponse({ type: VoteSummaryDto })
  async votes(@Param('date', ParseDatePipe) date: string): Promise<VoteSummaryDto> {
    const summary = await this.menus.voteSummary(date);
    return { ...summary, menu: toMenuDto(summary.menu) };
  }
}
