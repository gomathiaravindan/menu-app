import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { MealType } from './menu.entity';

export enum Pricing {
  /** Price × the count the customer enters. */
  PerPiece = 'per_piece',
  /** Price of one set (e.g. a pair of pooris) × the number of sets the customer enters. Main dishes only. */
  PerSet = 'per_set',
  /** Charged once when the customer says yes to the meal. */
  Fixed = 'fixed',
}

/** Groups within a meal. Which groups a meal has: see groupsFor in dishes/rules.ts. */
export type DishGroup = 'main' | 'curry' | 'side';

/** A dish the admin sets up once and ticks when posting a meal. Hidden, never deleted. */
@Entity('dishes')
export class Dish {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  meal: MealType;

  @Column({ type: 'varchar' })
  group: DishGroup;

  @Column({ type: 'varchar', length: 60 })
  name: string;

  /** Rupees: per piece or for the whole dish, depending on pricing. */
  @Column({ type: 'int' })
  price: number;

  @Column({ type: 'varchar' })
  pricing: Pricing;

  /** Pieces in one set, for per-set dishes (2 = a pair); null for other pricing. */
  @Column({ type: 'int', nullable: true })
  setSize: number | null;

  /** Whether customers enter how many they want. Always true for per-piece and per-set dishes. */
  @Column({ default: false })
  countEnabled: boolean;

  @Column({ default: true })
  active: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
