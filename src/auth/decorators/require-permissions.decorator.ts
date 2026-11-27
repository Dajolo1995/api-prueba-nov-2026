import { SetMetadata } from '@nestjs/common';
import type { Permission } from '../../roles/permissions';

export const PERMISSIONS_KEY = 'requiredPermissions';

/** PermissionsGuard lets the request through only if the user has ALL of them. */
export const RequirePermissions = (
  ...permissions: Permission[]
): MethodDecorator & ClassDecorator =>
  SetMetadata(PERMISSIONS_KEY, permissions);
