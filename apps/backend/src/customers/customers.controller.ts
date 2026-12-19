import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  PartialType,
} from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { ArrayMinSize, IsArray, IsBoolean, IsIn, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { Roles } from '../common/auth';
import { MEAL_ORDER, MealType, User, UserRole } from '../entities';
import { ALL_MEALS, normalizeMeals } from '../subscriptions/rules';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';

export class CreateCustomerDto {
  @ApiProperty({ example: 'Priya' })
  @IsString()
  @MinLength(1)
  name: string;

  @ApiProperty({ example: '9876543210', description: '10-digit mobile number, used to log in' })
  @Matches(/^\d{10}$/, { message: 'phone must be a 10-digit number' })
  phone: string;

  @ApiProperty({ minLength: 6, description: 'First password; share it with the customer' })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({ enum: MealType, isArray: true, description: 'Meals the customer subscribes to (default all three)' })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'Choose at least one meal' })
  @IsIn(MEAL_ORDER, { each: true })
  meals?: MealType[];
}

export class UpdateCustomerDto extends PartialType(CreateCustomerDto) {
  @ApiPropertyOptional({ description: 'Inactive customers cannot log in and get no reminders or bills' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class CustomerDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() phone: string;
  @ApiProperty() active: boolean;
  @ApiProperty({ enum: MealType, isArray: true }) meals: MealType[];
  @ApiProperty() createdAt: Date;
}

const toDto = ({ id, name, phone, active, meals, createdAt }: User): CustomerDto => ({ id, name, phone, active, meals, createdAt });

@ApiTags('Admin: customers')
@ApiBearerAuth()
@Roles(UserRole.Admin)
@Controller('admin/customers')
export class CustomersController {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all customers' })
  @ApiOkResponse({ type: [CustomerDto] })
  async list(): Promise<CustomerDto[]> {
    const rows = await this.users.find({ where: { role: UserRole.Customer }, order: { name: 'ASC' } });
    return rows.map(toDto);
  }

  @Post()
  @ApiOperation({ summary: 'Onboard a new customer' })
  @ApiCreatedResponse({ type: CustomerDto })
  @ApiConflictResponse({ description: 'Phone number already registered' })
  async create(@Body() dto: CreateCustomerDto): Promise<CustomerDto> {
    if (await this.users.exists({ where: { phone: dto.phone } })) {
      throw new ConflictException('This phone number is already registered');
    }
    const user = await this.users.save(
      this.users.create({
        name: dto.name,
        phone: dto.phone,
        passwordHash: await bcrypt.hash(dto.password, 10),
        role: UserRole.Customer,
        meals: normalizeMeals(dto.meals ?? ALL_MEALS),
      }),
    );
    return toDto(user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit a customer, reset their password, or deactivate them' })
  @ApiOkResponse({ type: CustomerDto })
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCustomerDto): Promise<CustomerDto> {
    const user = await this.users.findOne({ where: { id, role: UserRole.Customer } });
    if (!user) {
      throw new NotFoundException('Customer not found');
    }
    if (dto.phone && dto.phone !== user.phone && (await this.users.exists({ where: { phone: dto.phone } }))) {
      throw new ConflictException('This phone number is already registered');
    }
    const changes: Partial<User> = {};
    if (dto.name !== undefined) changes.name = dto.name;
    if (dto.phone !== undefined) changes.phone = dto.phone;
    if (dto.active !== undefined) changes.active = dto.active;
    if (dto.password !== undefined) changes.passwordHash = await bcrypt.hash(dto.password, 10);
    if (Object.keys(changes).length) await this.users.update({ id }, changes);
    const meals = dto.meals !== undefined ? await this.subscriptions.set(id, dto.meals) : user.meals;
    return toDto({ ...user, ...changes, meals });
  }
}
