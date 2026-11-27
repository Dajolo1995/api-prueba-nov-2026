import { HttpException, HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcryptjs';
import { ErrorService } from '../common/errors/error.service';
import { rejection } from '../test-utils/http-context';
import type { UserWithRole } from '../users/users.mapper';
import type { UsersQueryService } from '../users/users-query.service';
import { AuthService, INVALID_CREDENTIALS } from './auth.service';
import type { JwtPayload } from './authenticated-user';

const SECRET = 'test-secret';

describe('AuthService', () => {
  let user: UserWithRole & { passwordHash: string };
  let usersQuery: { findByUsernameWithPassword: jest.Mock };
  let jwt: JwtService;
  let service: AuthService;

  beforeAll(async () => {
    user = {
      id: 7,
      username: 'admin@prueba.local',
      passwordHash: await hash('Admin123!', 4),
      role: {
        id: 1,
        code: 'admin',
        name: 'Administrador',
        weight: 1,
        permissions: [],
        deletedAt: null,
      },
      deletedAt: null,
    } as unknown as UserWithRole & { passwordHash: string };
  });

  beforeEach(() => {
    usersQuery = { findByUsernameWithPassword: jest.fn() };
    jwt = new JwtService({ secret: SECRET, signOptions: { expiresIn: '1h' } });
    service = new AuthService(
      usersQuery as unknown as UsersQueryService,
      jwt,
      new ErrorService(),
    );
  });

  it('returns a token carrying the user id, username and role code', async () => {
    usersQuery.findByUsernameWithPassword.mockResolvedValue(user);

    const { accessToken } = await service.login({
      username: 'admin@prueba.local',
      password: 'Admin123!',
    });

    const payload = await jwt.verifyAsync<JwtPayload>(accessToken, {
      secret: SECRET,
    });
    expect(payload).toMatchObject({
      sub: 7,
      username: 'admin@prueba.local',
      role: 'admin',
    });
    expect((payload as JwtPayload & { exp?: number }).exp).toBeDefined();
  });

  it('answers 401 on a wrong password', async () => {
    usersQuery.findByUsernameWithPassword.mockResolvedValue(user);

    const error = (await rejection(
      service.login({ username: 'admin@prueba.local', password: 'mala' }),
    )) as HttpException;

    expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
    expect(error.message).toBe(INVALID_CREDENTIALS);
  });

  it('answers the same 401 and message for an unknown user', async () => {
    usersQuery.findByUsernameWithPassword.mockResolvedValue(null);

    const error = (await rejection(
      service.login({ username: 'nadie@prueba.local', password: 'Admin123!' }),
    )) as HttpException;

    expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
    expect(error.message).toBe(INVALID_CREDENTIALS);
  });

  it('rejects a user whose role was soft-deleted', async () => {
    usersQuery.findByUsernameWithPassword.mockResolvedValue(
      Object.assign({}, user, {
        role: Object.assign({}, user.role, { deletedAt: new Date() }),
      }),
    );

    const error = (await rejection(
      service.login({ username: 'admin@prueba.local', password: 'Admin123!' }),
    )) as HttpException;

    expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
  });
});
