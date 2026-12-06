import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('menus')
export class Menu {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Calendar date in IST, YYYY-MM-DD. One menu per day. */
  @Column({ type: 'date', unique: true })
  date: string;

  @Column({ type: 'text' })
  items: string;

  /** Price of one meal in rupees. */
  @Column({ type: 'int' })
  price: number;

  @Column({ default: false })
  finalCountSent: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
