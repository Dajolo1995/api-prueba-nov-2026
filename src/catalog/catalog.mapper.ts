import type { Category, SubCategory } from '@prisma/client';

export interface CatalogItemResponse {
  code: string;
  name: string | null;
}

export const toCatalogItem = (
  item: Pick<Category | SubCategory, 'code' | 'name'>,
): CatalogItemResponse => ({ code: item.code, name: item.name });
