/** Permission codes stored in roles.permissions. */
export const CATALOG_READ = 'catalog.read';
export const PRODUCTS_READ = 'products.read';
export const PRODUCTS_CREATE = 'products.create';
export const PRODUCTS_UPDATE = 'products.update';
export const PRODUCTS_DELETE = 'products.delete';
export const USERS_READ = 'users.read';
export const USERS_CREATE = 'users.create';
export const USERS_UPDATE = 'users.update';
export const USERS_DELETE = 'users.delete';
export const ROLES_READ = 'roles.read';
export const ROLES_CREATE = 'roles.create';
export const ROLES_UPDATE = 'roles.update';
export const ROLES_DELETE = 'roles.delete';

export const ALL_PERMISSIONS = [
  CATALOG_READ,
  PRODUCTS_READ,
  PRODUCTS_CREATE,
  PRODUCTS_UPDATE,
  PRODUCTS_DELETE,
  USERS_READ,
  USERS_CREATE,
  USERS_UPDATE,
  USERS_DELETE,
  ROLES_READ,
  ROLES_CREATE,
  ROLES_UPDATE,
  ROLES_DELETE,
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export const isPermission = (value: unknown): value is Permission =>
  (ALL_PERMISSIONS as readonly unknown[]).includes(value);

/** Code of the built-in role that always keeps every permission. */
export const ADMIN_ROLE_CODE = 'admin';
