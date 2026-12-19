import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

export enum MealType {
  Breakfast = 'breakfast',
  Lunch = 'lunch',
  Dinner = 'dinner',
}

/** The order meals are shown in everywhere. */
export const MEAL_ORDER: MealType[] = [MealType.Breakfast, MealType.Lunch, MealType.Dinner];

export const byMealOrder = <T extends { meal: MealType }>(a: T, b: T): number =>
  MEAL_ORDER.indexOf(a.meal) - MEAL_ORDER.indexOf(b.meal);

@Entity('menus')
@Unique('UQ_menus_date_meal', ['date', 'meal'])
export class Menu {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Calendar date in IST, YYYY-MM-DD. Up to one menu per meal per day. */
  @Column({ type: 'date' })
  date: string;

  /** Menus from before meals were split default to lunch. */
  @Column({ type: 'varchar', default: MealType.Lunch })
  meal: MealType;

  @Column({ type: 'text' })
  items: string;

  /** Price of this meal in rupees. */
  @Column({ type: 'int' })
  price: number;

  /** Set on each of a day's meals once the 10 PM final count has been sent. */
  @Column({ default: false })
  finalCountSent: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
