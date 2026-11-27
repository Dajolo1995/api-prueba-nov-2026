import { Injectable } from '@nestjs/common';
import type { Category, SubCategory } from '@prisma/client';
import { ErrorService } from '../common/errors/error.service';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogItemResponse, toCatalogItem } from './catalog.mapper';

/**
 * Read-only catalog: categories and subcategories come from the CSV load and
 * are not edited through the API, so this module has no command service.
 */
@Injectable()
export class CatalogQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly errors: ErrorService,
  ) {}

  /**
   * Not paginated on purpose: it is a small, fixed list (5 categories in the
   * CSV) used to fill a select in the product form.
   */
  async findCategories(): Promise<CatalogItemResponse[]> {
    try {
      const rows = await this.prisma.category.findMany({
        orderBy: { code: 'asc' },
      });
      return rows.map(toCatalogItem);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Subcategories of a category (also a small list, not paginated), or 404. */
  async findSubCategories(
    categoryCode: string,
  ): Promise<CatalogItemResponse[]> {
    try {
      const category = await this.findCategoryByCode(categoryCode);
      if (!category)
        this.errors.notFound(`La Categoría ${categoryCode} no existe`);
      const rows = await this.prisma.subCategory.findMany({
        where: { categoryId: category.id },
        orderBy: { code: 'asc' },
      });
      return rows.map(toCatalogItem);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  async findCategoryByCode(code: string): Promise<Category | null> {
    try {
      return await this.prisma.category.findUnique({ where: { code } });
    } catch (error) {
      this.errors.handle(error);
    }
  }

  async findSubCategoryByCode(code: string): Promise<SubCategory | null> {
    try {
      return await this.prisma.subCategory.findUnique({ where: { code } });
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
