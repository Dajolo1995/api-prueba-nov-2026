import { HttpException, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorService } from '../../common/errors/error.service';
import {
  ALL_PERMISSIONS,
  CATALOG_READ,
  PRODUCTS_CREATE,
  PRODUCTS_READ,
} from '../../roles/permissions';
import { httpContext } from '../../test-utils/http-context';
import type { AuthenticatedUser } from '../authenticated-user';
import { PermissionsGuard } from './permissions.guard';

const user = (code: string, permissions: string[]): AuthenticatedUser =>
  ({
    id: 1,
    username: `${code}@prueba.local`,
    role: { id: 1, code, name: code, weight: 1 },
    permissions,
  }) as AuthenticatedUser;

const manager = user('manager', [CATALOG_READ, PRODUCTS_READ]);
const admin = user('admin', [...ALL_PERMISSIONS]);

describe('PermissionsGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: PermissionsGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    guard = new PermissionsGuard(
      reflector as unknown as Reflector,
      new ErrorService(),
    );
  });

  it('answers 403 when a manager calls a products.create route', () => {
    reflector.getAllAndOverride.mockReturnValue([PRODUCTS_CREATE]);

    let error: HttpException | undefined;
    try {
      guard.canActivate(httpContext({ user: manager }));
    } catch (caught) {
      error = caught as HttpException;
    }

    expect(error?.getStatus()).toBe(HttpStatus.FORBIDDEN);
    expect(error?.message).toBe('No tienes permisos para realizar esta acción');
  });

  it('lets an admin through', () => {
    reflector.getAllAndOverride.mockReturnValue([PRODUCTS_CREATE]);
    expect(guard.canActivate(httpContext({ user: admin }))).toBe(true);
  });

  it('requires every listed permission, not just one', () => {
    reflector.getAllAndOverride.mockReturnValue([
      PRODUCTS_READ,
      PRODUCTS_CREATE,
    ]);
    expect(() => guard.canActivate(httpContext({ user: manager }))).toThrow(
      HttpException,
    );
  });

  it('lets a route without @RequirePermissions through', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(httpContext({ user: manager }))).toBe(true);
  });
});
