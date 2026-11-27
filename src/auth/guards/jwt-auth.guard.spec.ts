import { HttpException, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ErrorService } from '../../common/errors/error.service';
import { httpContext, rejection } from '../../test-utils/http-context';
import type { UserWithRole } from '../../users/users.mapper';
import type { UsersQueryService } from '../../users/users-query.service';
import type { AuthenticatedRequest } from '../authenticated-user';
import { JwtAuthGuard } from './jwt-auth.guard';

const SECRET = 'api-secret';

const activeUser = {
  id: 1,
  username: 'admin@prueba.local',
  role: {
    id: 1,
    code: 'admin',
    name: 'Administrador',
    weight: 1,
    permissions: ['products.read'],
    deletedAt: null,
  },
  deletedAt: null,
} as unknown as UserWithRole;

describe('JwtAuthGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let usersQuery: { findActiveById: jest.Mock };
  let jwt: JwtService;
  let guard: JwtAuthGuard;

  const bearer = (token: string): AuthenticatedRequest =>
    ({ headers: { authorization: `Bearer ${token}` } }) as AuthenticatedRequest;

  const statusOf = async (request: object): Promise<number> =>
    (
      (await rejection(
        guard.canActivate(httpContext(request)),
      )) as HttpException
    ).getStatus();

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
    usersQuery = { findActiveById: jest.fn().mockResolvedValue(activeUser) };
    jwt = new JwtService({ secret: SECRET });
    guard = new JwtAuthGuard(
      reflector as unknown as Reflector,
      jwt,
      usersQuery as unknown as UsersQueryService,
      new ErrorService(),
    );
  });

  it('answers 401 "Falta el token de acceso" without an Authorization header', async () => {
    const error = (await rejection(
      guard.canActivate(httpContext({ headers: {} })),
    )) as HttpException;

    expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
    expect(error.message).toBe('Falta el token de acceso');
  });

  it('answers 401 for a token signed with another secret, whatever headers the client sends', async () => {
    const forged = await jwt.signAsync({ sub: 1 }, { secret: 'otro-secreto' });
    const request = {
      headers: {
        authorization: `Bearer ${forged}`,
        'x-jwt-secret': 'otro-secreto',
      },
    };

    expect(await statusOf(request)).toBe(HttpStatus.UNAUTHORIZED);
    expect(usersQuery.findActiveById).not.toHaveBeenCalled();
  });

  it('answers 401 for an expired token', async () => {
    const expired = await jwt.signAsync({
      sub: 1,
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    expect(await statusOf(bearer(expired))).toBe(HttpStatus.UNAUTHORIZED);
  });

  it('answers 401 when the user was soft-deleted after the token was issued', async () => {
    usersQuery.findActiveById.mockResolvedValue(null);
    const token = await jwt.signAsync({ sub: 1 });

    const error = (await rejection(
      guard.canActivate(httpContext(bearer(token))),
    )) as HttpException;

    expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
    expect(error.message).toBe('Token inválido o vencido');
  });

  it('answers 401 when the role was soft-deleted', async () => {
    usersQuery.findActiveById.mockResolvedValue(
      Object.assign({}, activeUser, {
        role: Object.assign({}, activeUser.role, { deletedAt: new Date() }),
      }),
    );
    const token = await jwt.signAsync({ sub: 1 });
    expect(await statusOf(bearer(token))).toBe(HttpStatus.UNAUTHORIZED);
  });

  it('lets @Public routes through without a token', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    await expect(guard.canActivate(httpContext({ headers: {} }))).resolves.toBe(
      true,
    );
  });

  it('sets request.user from the database, not from the token', async () => {
    const token = await jwt.signAsync({ sub: 1, role: 'manager' });
    const request = bearer(token);

    await expect(guard.canActivate(httpContext(request))).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 1,
      username: 'admin@prueba.local',
      role: { id: 1, code: 'admin', name: 'Administrador', weight: 1 },
      permissions: ['products.read'],
    });
  });
});
