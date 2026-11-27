import { Injectable } from '@nestjs/common';
import type { SubCategory } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CatalogQueryService } from '../catalog/catalog-query.service';
import { ErrorService } from '../common/errors/error.service';
import { ProductInputDto } from './dto/product-input.dto';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsQueryService } from './products-query.service';
import {
  PRODUCT_INCLUDE,
  ProductResponse,
  toProductResponse,
} from './products.mapper';

/** Current time truncated to whole seconds, the precision the API returns. */
const nowInSeconds = (): Date => new Date(Math.floor(Date.now() / 1000) * 1000);

/**
 * Write side of products. Audit fields always come from the server: the
 * authenticated user and the current time, never from the request body.
 */
@Injectable()
export class ProductsCommandService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productsQuery: ProductsQueryService,
    private readonly catalogQuery: CatalogQueryService,
    private readonly errors: ErrorService,
  ) {}

  async create(
    dto: ProductInputDto,
    user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    try {
      await this.assertUpcFree(dto.upcCode);
      const subCategory = await this.resolveSubCategory(dto);
      const now = nowInSeconds();
      const product = await this.prisma.product.create({
        data: {
          sourceId: null,
          upcCode: dto.upcCode,
          upcDescription: dto.upcDescription ?? null,
          subCategoryId: subCategory.id,
          dateAdded: now,
          updatedDate: now,
          addedBy: user.username,
          modifiedBy: user.username,
        },
        include: PRODUCT_INCLUDE,
      });
      return toProductResponse(product);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Full replacement (PUT): a missing description becomes null. dateAdded and addedBy are kept. */
  async update(
    id: number,
    dto: ProductInputDto,
    user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    try {
      await this.productsQuery.findById(id);
      await this.assertUpcFree(dto.upcCode, id);
      const subCategory = await this.resolveSubCategory(dto);
      const product = await this.prisma.product.update({
        where: { id },
        data: {
          upcCode: dto.upcCode,
          upcDescription: dto.upcDescription ?? null,
          subCategoryId: subCategory.id,
          updatedDate: nowInSeconds(),
          modifiedBy: user.username,
        },
        include: PRODUCT_INCLUDE,
      });
      return toProductResponse(product);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Soft delete: the row stays with deleted_at set. */
  async remove(id: number): Promise<void> {
    try {
      await this.productsQuery.findById(id);
      await this.prisma.product.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** The UPC may not belong to another active product (deleted ones do not count). */
  private async assertUpcFree(
    upcCode: string,
    exceptId?: number,
  ): Promise<void> {
    try {
      const existing = await this.productsQuery.findActiveByUpc(upcCode);
      if (existing && existing.id !== exceptId) {
        this.errors.conflict(`El UpcCode ${upcCode} ya existe`);
      }
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Category and subcategory must exist and the subcategory must belong to the category. */
  private async resolveSubCategory({
    categoryCode,
    subCategoryCode,
  }: ProductInputDto): Promise<SubCategory> {
    try {
      const category = await this.catalogQuery.findCategoryByCode(categoryCode);
      if (!category)
        this.errors.badRequest(`La Categoría ${categoryCode} no existe`);
      const subCategory =
        await this.catalogQuery.findSubCategoryByCode(subCategoryCode);
      if (!subCategory) {
        this.errors.badRequest(`La SubCategoría ${subCategoryCode} no existe`);
      }
      if (subCategory.categoryId !== category.id) {
        this.errors.badRequest(
          `La SubCategoría ${subCategoryCode} no pertenece a la Categoría ${categoryCode}`,
        );
      }
      return subCategory;
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
