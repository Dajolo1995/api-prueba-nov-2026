import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorService } from '../../common/errors/error.service';
import type { Permission } from '../../roles/permissions';
import type { AuthenticatedRequest } from '../authenticated-user';
import { PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';

/**
 * Global guard that runs after JwtAuthGuard: when a route declares
 * @RequirePermissions, the user must have every one of them, or 403.
 * Routes without the decorator only need a valid token.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly errors: ErrorService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    try {
      const required = this.reflector.getAllAndOverride<
        Permission[] | undefined
      >(PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);
      if (!required?.length) return true;

      const { user } = context
        .switchToHttp()
        .getRequest<AuthenticatedRequest>();
      const allowed =
        !!user &&
        required.every((permission) => user.permissions.includes(permission));
      if (!allowed) this.errors.forbidden();
      return true;
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
