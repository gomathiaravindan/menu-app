import { BadRequestException, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/auth';
import { ParseDatePipe } from '../common/pipes';
import { UserRole } from '../entities';
import { MenusService } from '../menus/menus.service';
import { RemindersService } from './reminders.service';

export class ReminderSentDto {
  @ApiProperty({ description: 'How many customers were reminded' }) sent: number;
}

@ApiTags('Admin: menus')
@ApiBearerAuth()
@Roles(UserRole.Admin)
@Controller('admin/menus')
export class AdminRemindersController {
  constructor(
    private readonly reminders: RemindersService,
    private readonly menus: MenusService,
  ) {}

  @Post(':date/remind')
  @HttpCode(200)
  @ApiOperation({ summary: 'Remind customers who have not answered the meals of a date that are still open' })
  @ApiOkResponse({ type: ReminderSentDto })
  @ApiBadRequestResponse({ description: 'No meals posted for that date, or voting has closed' })
  async remind(@Param('date', ParseDatePipe) date: string): Promise<ReminderSentDto> {
    const posted = await this.menus.findForDate(date);
    if (posted.length === 0) {
      throw new BadRequestException('No meals are posted for that date');
    }
    if (!posted.some((m) => this.menus.isOpen(date, m.meal))) {
      throw new BadRequestException('Voting for that date has closed');
    }
    return { sent: await this.reminders.remindCustomersToVote(date) };
  }
}
