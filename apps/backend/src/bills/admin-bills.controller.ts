import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProperty, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/auth';
import { ParseMonthPipe } from '../common/pipes';
import { zonedParts } from '../common/time';
import { UserRole } from '../entities';
import { BillsService } from './bills.service';
import { BillDetailsDto } from './bill-details.dto';

export class BillLineDto {
  @ApiProperty() userId: string;
  @ApiProperty() name: string;
  @ApiProperty() phone: string;
  @ApiProperty({ description: 'Meals voted yes in the month' }) meals: number;
  @ApiProperty({ description: 'Amount in rupees' }) amount: number;
}

export class MonthBillsDto {
  @ApiProperty({ example: '2026-12' }) month: string;
  @ApiProperty({ description: 'True once bills are final (last day of the month, 6 PM IST)' }) published: boolean;
  @ApiProperty() total: number;
  @ApiProperty({ type: [BillLineDto] }) lines: BillLineDto[];
}

export class TopCustomerDto extends BillLineDto {
  @ApiProperty() rank: number;
}

@ApiTags('Admin: bills')
@ApiBearerAuth()
@Roles(UserRole.Admin)
@Controller('admin')
export class AdminBillsController {
  constructor(private readonly bills: BillsService) {}

  @Get('bills')
  @ApiOperation({ summary: "Each customer's bill for a month: final once published, otherwise a running preview" })
  @ApiQuery({ name: 'month', required: false, example: '2026-12', description: 'Defaults to the current month' })
  @ApiOkResponse({ type: MonthBillsDto })
  forMonth(@Query('month', ParseMonthPipe) month?: string): Promise<MonthBillsDto> {
    return this.bills.forMonth(month ?? zonedParts().month);
  }

  @Get('bills/:userId/details')
  @ApiOperation({ summary: "One customer's bill for a month, day by day: each meal they said yes to and its price" })
  @ApiQuery({ name: 'month', required: false, example: '2026-12', description: 'Defaults to the current month' })
  @ApiOkResponse({ type: BillDetailsDto })
  details(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query('month', ParseMonthPipe) month?: string,
  ): Promise<BillDetailsDto> {
    return this.bills.details(userId, month ?? zonedParts().month);
  }

  @Get('top-customers')
  @ApiOperation({ summary: 'Most valuable customers of a month, ranked by meals taken, then amount' })
  @ApiQuery({ name: 'month', required: false, example: '2026-12' })
  @ApiOkResponse({ type: [TopCustomerDto] })
  async top(@Query('month', ParseMonthPipe) month?: string): Promise<TopCustomerDto[]> {
    const lines = (await this.bills.forMonth(month ?? zonedParts().month)).lines;
    return lines
      .filter((l) => l.meals > 0)
      .sort((a, b) => b.meals - a.meals || b.amount - a.amount)
      .slice(0, 10)
      .map((l, i) => ({ ...l, rank: i + 1 }));
  }
}
