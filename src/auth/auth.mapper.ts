import type { AuthenticatedUser } from './authenticated-user';

export interface MeResponse {
  id: number;
  username: string;
  role: { code: string; name: string; weight: number };
  permissions: string[];
}

export const toMeResponse = (user: AuthenticatedUser): MeResponse => ({
  id: user.id,
  username: user.username,
  role: {
    code: user.role.code,
    name: user.role.name,
    weight: user.role.weight,
  },
  permissions: user.permissions,
});
