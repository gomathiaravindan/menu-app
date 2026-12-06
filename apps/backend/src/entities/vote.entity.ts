import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';
import { Menu } from './menu.entity';
import { User } from './user.entity';

@Entity('votes')
@Unique(['menuId', 'userId'])
export class Vote {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  menuId: string;

  @ManyToOne(() => Menu, { onDelete: 'CASCADE' })
  menu: Menu;

  @Column()
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user: User;

  @Column()
  yes: boolean;

  @UpdateDateColumn()
  updatedAt: Date;
}
