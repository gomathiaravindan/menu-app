import { BadRequestException, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/auth';
import { ParseDatePipe } from '../common/pipes';
import { isVotingOpen } from '../common/time';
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
  @ApiOperation({ summary: 'Remind customers who have not answered every meal for a date (while voting is open)' })
  @ApiOkResponse({ type: ReminderSentDto })
  @ApiBadRequestResponse({ description: 'No meals posted for that date, or voting has closed' })
  async remind(@Param('date', ParseDatePipe) date: string): Promise<ReminderSentDto> {
    if ((await this.menus.findForDate(date)).length === 0) {
      throw new BadRequestException('No meals are posted for that date');
    }
    if (!isVotingOpen(date, this.menus.cutoffTime)) {
      throw new BadRequestException('Voting for that date has closed');
    }
    return { sent: await this.reminders.remindCustomersToVote(date) };
  }
}
