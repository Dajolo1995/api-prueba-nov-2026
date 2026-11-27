import {
  ALL_PERMISSIONS,
  CATALOG_READ,
  Permission,
  PRODUCTS_READ,
} from '../roles/permissions';

export interface RoleSeed {
  code: string;
  name: string;
  weight: number;
  permissions: Permission[];
}

export interface UserSeed {
  username: string;
  /** Plain text only here, as seed input; it is stored as a bcrypt hash. */
  password: string;
  roleCode: string;
}

export const BCRYPT_ROUNDS = 10;

export const ROLE_SEEDS: RoleSeed[] = [
  {
    code: 'admin',
    name: 'Administrador',
    weight: 1,
    permissions: [...ALL_PERMISSIONS],
  },
  {
    code: 'manager',
    name: 'Gerente',
    weight: 2,
    permissions: [CATALOG_READ, PRODUCTS_READ],
  },
];

export const USER_SEEDS: UserSeed[] = [
  // Test credentials from the assignment PDF.
  { username: 'admin@prueba.local', password: 'Admin123!', roleCode: 'admin' },
  {
    username: 'manager@prueba.local',
    password: 'Manager123!',
    roleCode: 'manager',
  },
];
