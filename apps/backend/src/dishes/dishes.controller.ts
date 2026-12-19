import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { Roles } from '../common/auth';
import { DishGroup, MealType, Pricing, UserRole } from '../entities';
import { DishesService } from './dishes.service';

const GROUPS: DishGroup[] = ['main', 'curry', 'side'];

export class CreateDishDto {
  @ApiProperty({ enum: MealType }) @IsEnum(MealType) meal: MealType;
  @ApiProperty({ enum: GROUPS, description: 'Breakfast/dinner: main, side. Lunch: main (rice), curry, side.' })
  @IsIn(GROUPS)
  group: DishGroup;
  @ApiProperty({ example: 'Dosa' }) @IsString() @Length(1, 60) name: string;
  @ApiProperty({ example: 15, description: 'Rupees, per piece or for the whole dish' }) @IsInt() @Min(0) price: number;
  @ApiProperty({ enum: Pricing, description: 'per_piece, per_set (main dishes only) or fixed' })
  @IsEnum(Pricing)
  pricing: Pricing;
  @ApiPropertyOptional({ type: Number, nullable: true, example: 2, description: 'Pieces in a set, for per_set (2 to 10, default 2)' })
  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(10)
  setSize?: number | null;
  @ApiProperty({ description: 'Ask customers how many they want (always on for per-piece and per-set dishes)' })
  @IsBoolean()
  countEnabled: boolean;
}

export class UpdateDishDto extends PartialType(CreateDishDto) {
  @ApiPropertyOptional({ description: 'false hides the dish from new menus' }) @IsOptional() @IsBoolean() active?: boolean;
}

export class DishDto extends CreateDishDto {
  @ApiProperty() id: string;
  @ApiProperty() active: boolean;
}

const toDto = ({ id, meal, group, name, price, pricing, setSize, countEnabled, active }: DishDto): DishDto => ({
  id,
  meal,
  group,
  name,
  price,
  pricing,
  setSize: setSize ?? null,
  countEnabled,
  active,
});

@ApiTags('Admin: dishes')
@ApiBearerAuth()
@Roles(UserRole.Admin)
@Controller('admin/dishes')
export class DishesController {
  constructor(private readonly dishes: DishesService) {}

  @Get()
  @ApiOperation({ summary: 'All dishes, hidden ones included' })
  @ApiOkResponse({ type: [DishDto] })
  async list(): Promise<DishDto[]> {
    return (await this.dishes.list()).map(toDto);
  }

  @Post()
  @ApiOperation({ summary: 'Add a dish' })
  @ApiOkResponse({ type: DishDto })
  async create(@Body() dto: CreateDishDto): Promise<DishDto> {
    return toDto(await this.dishes.create(dto));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit or hide a dish (posted menus keep their copy)' })
  @ApiOkResponse({ type: DishDto })
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateDishDto): Promise<DishDto> {
    return toDto(await this.dishes.update(id, dto));
  }
}
