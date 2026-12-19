import { ApiProperty } from '@nestjs/swagger';
import { MealType } from '../entities';

class BillLineDto {
  @ApiProperty({ example: 'Dosa' }) name: string;
  @ApiProperty({ type: Number, nullable: true, description: 'How many, for per-piece dishes; null for fixed' })
  count: number | null;
  @ApiProperty({ description: 'Price per piece, or of the dish' }) unitPrice: number;
  @ApiProperty({ description: 'Rupees for this line' }) amount: number;
}

class BillMealDto {
  @ApiProperty({ enum: MealType }) meal: MealType;
  @ApiProperty() items: string;
  @ApiProperty({ description: 'What this meal cost in rupees' }) price: number;
  @ApiProperty({ type: [BillLineDto] }) lines: BillLineDto[];
}

class BillDayDto {
  @ApiProperty({ example: '2026-12-01' }) date: string;
  @ApiProperty({ description: 'Day total in rupees' }) total: number;
  @ApiProperty({ type: [BillMealDto] }) meals: BillMealDto[];
}

export class BillDetailsDto {
  @ApiProperty({ example: '2026-12' }) month: string;
  @ApiProperty({ description: 'Meals said yes to in the month' }) meals: number;
  @ApiProperty({ description: 'Month total in rupees' }) amount: number;
  @ApiProperty({ type: [BillDayDto], description: 'Only days with at least one meal' }) days: BillDayDto[];
}
