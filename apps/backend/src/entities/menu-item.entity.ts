import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Dish, DishGroup, Pricing } from './dish.entity';
import { Menu } from './menu.entity';

/**
 * A dish on one posted meal. Name, price, pricing and count switch are copied when the dish is
 * ticked, so later edits to the dish never change posted menus or bills.
 */
@Entity('menu_items')
@Unique('UQ_menu_items_menu_dish', ['menuId', 'dishId'])
export class MenuItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  menuId: string;

  @ManyToOne(() => Menu, { onDelete: 'CASCADE' })
  menu: Menu;

  @Column({ type: 'uuid', nullable: true })
  dishId: string | null;

  @ManyToOne(() => Dish, { onDelete: 'SET NULL', nullable: true })
  dish: Dish | null;

  @Column({ type: 'varchar' })
  group: DishGroup;

  @Column({ type: 'varchar', length: 60 })
  name: string;

  @Column({ type: 'int' })
  price: number;

  @Column({ type: 'varchar' })
  pricing: Pricing;

  @Column({ type: 'int', nullable: true })
  setSize: number | null;

  @Column()
  countEnabled: boolean;

  @Column({ type: 'int', default: 0 })
  position: number;
}
