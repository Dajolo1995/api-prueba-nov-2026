import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcryptjs';
import { ErrorService } from '../common/errors/error.service';
import { UsersQueryService } from '../users/users-query.service';
import type { JwtPayload } from './authenticated-user';
import { LoginDto } from './dto/login.dto';

/** Same message for an unknown user and a wrong password, so usernames cannot be probed. */
export const INVALID_CREDENTIALS = 'Usuario o contraseña incorrectos';

/**
 * bcrypt hash (10 rounds) of a random string nobody knows. Compared against
 * when the user does not exist, so both failure paths take about the same time.
 */
const DUMMY_HASH =
  '$2b$10$GJc0gfc0X4l8G21yCwWuzu.1twlZhz5zG1sGoxCg.s6UXEOcvLmDm';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersQuery: UsersQueryService,
    private readonly jwt: JwtService,
    private readonly errors: ErrorService,
  ) {}

  async login(dto: LoginDto): Promise<{ accessToken: string }> {
    try {
      const user = await this.usersQuery.findByUsernameWithPassword(
        dto.username,
      );
      const passwordOk = await compare(
        dto.password,
        user?.passwordHash ?? DUMMY_HASH,
      );
      // The query already excludes users whose role was soft-deleted; the
      // deletedAt check keeps that rule here as well.
      if (!user || user.role.deletedAt || !passwordOk) {
        this.errors.unauthorized(INVALID_CREDENTIALS);
      }

      const payload: JwtPayload = {
        sub: user.id,
        username: user.username,
        role: user.role.code,
      };
      return { accessToken: await this.jwt.signAsync(payload) };
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
