import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { AuthUser, CurrentUser } from '../common/auth';
import { NotificationsService } from './notifications.service';

export class NotificationDto {
  @ApiProperty() id: string;
  @ApiProperty() title: string;
  @ApiProperty() body: string;
  @ApiProperty() read: boolean;
  @ApiProperty() createdAt: Date;
}

export class PushTokenDto {
  @ApiPropertyOptional({ description: 'Expo push token; null to stop pushes', nullable: true })
  @IsOptional()
  @IsString()
  pushToken?: string | null;
}

@ApiTags('Reminders')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List my latest 50 reminders (admin or customer)' })
  @ApiOkResponse({ type: [NotificationDto] })
  async list(@CurrentUser() user: AuthUser): Promise<NotificationDto[]> {
    const rows = await this.notifications.list(user.id);
    return rows.map(({ id, title, body, read, createdAt }) => ({ id, title, body, read, createdAt }));
  }

  @Post(':id/read')
  @HttpCode(204)
  @ApiOperation({ summary: 'Mark one of my reminders as read' })
  @ApiNoContentResponse()
  markRead(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.notifications.markRead(user.id, id);
  }

  @Put('push-token')
  @HttpCode(204)
  @ApiOperation({ summary: 'Register this device for push reminders' })
  @ApiNoContentResponse()
  setPushToken(@CurrentUser() user: AuthUser, @Body() dto: PushTokenDto): Promise<void> {
    return this.notifications.setPushToken(user.id, dto.pushToken ?? null);
  }
}
