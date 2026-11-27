import type { Role } from '@prisma/client';
import { toIsoSeconds } from '../common/utils/date';
import type { Permission } from './permissions';

export interface RoleResponse {
  id: number;
  code: string;
  name: string;
  weight: number;
  permissions: Permission[];
  createdAt: string;
  updatedAt: string;
}

export const toRoleResponse = (role: Role): RoleResponse => ({
  id: role.id,
  code: role.code,
  name: role.name,
  weight: role.weight,
  // The API only ever writes values validated against ALL_PERMISSIONS.
  permissions: role.permissions as Permission[],
  createdAt: toIsoSeconds(role.createdAt),
  updatedAt: toIsoSeconds(role.updatedAt),
});
