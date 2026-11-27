import type { Category, Product, SubCategory } from '@prisma/client';
import { toIsoSecondsOrNull } from '../common/utils/date';

/** Include used by every product read, so the mapper can resolve both codes. */
export const PRODUCT_INCLUDE = {
  subCategory: { include: { category: true } },
} as const;

export type ProductWithCatalog = Product & {
  subCategory: SubCategory & { category: Category };
};

export interface ProductResponse {
  id: number;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string | null;
  updatedDate: string | null;
  addedBy: string | null;
  modifiedBy: string | null;
}

export const toProductResponse = (
  product: ProductWithCatalog,
): ProductResponse => ({
  id: product.id,
  upcCode: product.upcCode,
  upcDescription: product.upcDescription,
  categoryCode: product.subCategory.category.code,
  subCategoryCode: product.subCategory.code,
  dateAdded: toIsoSecondsOrNull(product.dateAdded),
  updatedDate: toIsoSecondsOrNull(product.updatedDate),
  addedBy: product.addedBy,
  modifiedBy: product.modifiedBy,
});
