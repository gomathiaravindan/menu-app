import { Injectable, Logger, OnApplicationBootstrap, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { User, UserRole } from '../entities';

export interface LoginResult {
  accessToken: string;
  user: Pick<User, 'id' | 'name' | 'phone' | 'role'>;
}

@Injectable()
export class AuthService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** Creates the first admin from ADMIN_* settings when no admin exists yet. */
  async onApplicationBootstrap(): Promise<void> {
    if (await this.users.exists({ where: { role: UserRole.Admin } })) {
      return;
    }
    const phone = this.config.get<string>('ADMIN_PHONE');
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!phone || !password) {
      this.logger.warn('No admin account yet: set ADMIN_PHONE and ADMIN_PASSWORD to create one.');
      return;
    }
    await this.users.save(
      this.users.create({
        name: this.config.get<string>('ADMIN_NAME') ?? 'Admin',
        phone,
        passwordHash: await bcrypt.hash(password, 10),
        role: UserRole.Admin,
      }),
    );
    this.logger.log(`Created admin account for ${phone}`);
  }

  async login(phone: string, password: string): Promise<LoginResult> {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where({ phone, active: true })
      .getOne();
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Wrong phone number or password');
    }
    const accessToken = await this.jwt.signAsync({ sub: user.id, role: user.role });
    return { accessToken, user: { id: user.id, name: user.name, phone: user.phone, role: user.role } };
  }

  async changePassword(userId: string, current: string, next: string): Promise<void> {
    const user = await this.users.createQueryBuilder('u').addSelect('u.passwordHash').where({ id: userId }).getOne();
    if (!user || !(await bcrypt.compare(current, user.passwordHash))) {
      throw new UnauthorizedException('Current password is wrong');
    }
    await this.users.update({ id: userId }, { passwordHash: await bcrypt.hash(next, 10) });
  }
}
