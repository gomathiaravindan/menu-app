import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { MEAL_ORDER, MealType } from '../entities';

@Injectable()
export class ParseDatePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
      throw new BadRequestException('date must be YYYY-MM-DD');
    }
    return value;
  }
}

@Injectable()
export class ParseMonthPipe implements PipeTransform<string | undefined, string | undefined> {
  transform(value: string | undefined): string | undefined {
    if (value === undefined || value === '') {
      return undefined;
    }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
      throw new BadRequestException('month must be YYYY-MM');
    }
    return value;
  }
}

@Injectable()
export class ParseMealPipe implements PipeTransform<string, MealType> {
  transform(value: string): MealType {
    if (!MEAL_ORDER.includes(value as MealType)) {
      throw new BadRequestException('meal must be breakfast, lunch or dinner');
    }
    return value as MealType;
  }
}
