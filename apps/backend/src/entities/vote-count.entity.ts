import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { MenuItem } from './menu-item.entity';
import { User } from './user.entity';

/** How many of a counted dish a customer wants, given when they say yes to the meal. */
@Entity('vote_counts')
@Unique('UQ_vote_counts_item_user', ['menuItemId', 'userId'])
export class VoteCount {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  menuItemId: string;

  @ManyToOne(() => MenuItem, { onDelete: 'CASCADE' })
  menuItem: MenuItem;

  @Column()
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user: User;

  @Column({ type: 'int' })
  count: number;
}
