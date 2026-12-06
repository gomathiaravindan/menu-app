import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { User } from './user.entity';

@Entity('bills')
@Unique(['userId', 'month'])
export class Bill {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user: User;

  /** YYYY-MM */
  @Column()
  month: string;

  @Column({ type: 'int' })
  meals: number;

  /** Total in rupees. */
  @Column({ type: 'int' })
  amount: number;

  @CreateDateColumn()
  publishedAt: Date;
}
