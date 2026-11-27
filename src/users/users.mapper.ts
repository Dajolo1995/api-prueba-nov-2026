import type { Role, User } from '@prisma/client';
import { toIsoSeconds } from '../common/utils/date';

/** A user row with its role, as returned with `include: { role: true }` (hash omitted). */
export type UserWithRole = Omit<User, 'passwordHash'> & { role: Role };

/** Public shape of a user. It never includes the password hash. */
export interface UserResponse {
  id: number;
  username: string;
  role: { id: number; code: string; name: string };
  createdAt: string;
  updatedAt: string;
}

export const toUserResponse = (user: UserWithRole): UserResponse => ({
  id: user.id,
  username: user.username,
  role: { id: user.role.id, code: user.role.code, name: user.role.name },
  createdAt: toIsoSeconds(user.createdAt),
  updatedAt: toIsoSeconds(user.updatedAt),
});
