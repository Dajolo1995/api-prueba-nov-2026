import type { Request } from 'express';
import type { Permission } from '../roles/permissions';
import type { UserWithRole } from '../users/users.mapper';

/**
 * The user behind the current request, built by JwtAuthGuard from the
 * database on every request (not from the token), so role changes and
 * deletions take effect immediately.
 */
export interface AuthenticatedUser {
  id: number;
  username: string;
  role: { id: number; code: string; name: string; weight: number };
  permissions: Permission[];
}

/** Claims signed into the access token. */
export interface JwtPayload {
  sub: number;
  username: string;
  role: string;
}

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };

/** Requires the role relation to be loaded. */
export const toAuthenticatedUser = (user: UserWithRole): AuthenticatedUser => ({
  id: user.id,
  username: user.username,
  role: {
    id: user.role.id,
    code: user.role.code,
    name: user.role.name,
    weight: user.role.weight,
  },
  // Only values validated against ALL_PERMISSIONS are ever written.
  permissions: user.role.permissions as Permission[],
});
