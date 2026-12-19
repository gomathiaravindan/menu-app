import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { MealType } from './menu.entity';

export enum UserRole {
  Admin = 'admin',
  Customer = 'customer',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true })
  phone: string;

  @Column({ select: false })
  passwordHash: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.Customer })
  role: UserRole;

  @Column({ default: true })
  active: boolean;

  /** Meals the customer subscribes to: only these are shown to them and asked about. */
  @Column({ type: 'simple-array', default: 'breakfast,lunch,dinner' })
  meals: MealType[];

  @Column({ type: 'varchar', nullable: true, select: false })
  pushToken: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
