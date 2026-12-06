import { Body, Controller, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { BillsService } from '../bills/bills.service';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { UserRole } from '../entities';
import { MenuDto, toMenuDto } from '../menus/menus.controller';
import { MenusService } from '../menus/menus.service';

export class VoteDto {
  @ApiProperty({ description: 'true = I will eat, false = skip' })
  @IsBoolean()
  yes: boolean;
}

export class MyMenuDto {
  @ApiProperty({ type: MenuDto }) menu: MenuDto;
  @ApiProperty() votingOpen: boolean;
  @ApiPropertyOptional({ type: Boolean, nullable: true, description: 'null if not voted yet' }) myVote: boolean | null;
}

export class MyBillDto {
  @ApiProperty({ example: '2026-11' }) month: string;
  @ApiProperty() meals: number;
  @ApiProperty({ description: 'Amount in rupees' }) amount: number;
  @ApiProperty() publishedAt: Date;
}

@ApiTags('Customer')
@ApiBearerAuth()
@Roles(UserRole.Customer)
@Controller('me')
export class MeController {
  constructor(
    private readonly menus: MenusService,
    private readonly bills: BillsService,
  ) {}

  @Get('menus')
  @ApiOperation({ summary: "Today's and upcoming menus with my yes/no" })
  @ApiOkResponse({ type: [MyMenuDto] })
  async menusList(@CurrentUser() user: AuthUser): Promise<MyMenuDto[]> {
    const rows = await this.menus.upcomingFor(user.id);
    return rows.map((r) => ({ ...r, menu: toMenuDto(r.menu) }));
  }

  @Put('menus/:menuId/vote')
  @ApiOperation({ summary: 'Mark yes or no for a menu (until the daily cutoff)' })
  @ApiOkResponse({ type: MyMenuDto })
  @ApiBadRequestResponse({ description: 'Voting has closed for this menu' })
  async vote(
    @CurrentUser() user: AuthUser,
    @Param('menuId', ParseUUIDPipe) menuId: string,
    @Body() dto: VoteDto,
  ): Promise<MyMenuDto> {
    const result = await this.menus.vote(user.id, menuId, dto.yes);
    return { ...result, menu: toMenuDto(result.menu) };
  }

  @Get('bills')
  @ApiOperation({ summary: 'My monthly bills (each appears on the last day of the month at 6 PM IST)' })
  @ApiOkResponse({ type: [MyBillDto] })
  async myBills(@CurrentUser() user: AuthUser): Promise<MyBillDto[]> {
    const rows = await this.bills.forCustomer(user.id);
    return rows.map(({ month, meals, amount, publishedAt }) => ({ month, meals, amount, publishedAt }));
  }
}
