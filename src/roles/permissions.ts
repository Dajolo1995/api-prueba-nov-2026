/** Permission codes stored in roles.permissions. */
export const CATALOG_READ = 'catalog.read';
export const PRODUCTS_READ = 'products.read';
export const PRODUCTS_CREATE = 'products.create';
export const PRODUCTS_UPDATE = 'products.update';
export const PRODUCTS_DELETE = 'products.delete';

export const ALL_PERMISSIONS = [
  CATALOG_READ,
  PRODUCTS_READ,
  PRODUCTS_CREATE,
  PRODUCTS_UPDATE,
  PRODUCTS_DELETE,
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];
