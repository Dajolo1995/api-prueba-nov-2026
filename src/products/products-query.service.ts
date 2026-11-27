import { Injectable } from '@nestjs/common';
import type { Prisma, Product } from '@prisma/client';
import { ErrorService } from '../common/errors/error.service';
import {
  Paginated,
  pageWindow,
  toPaginated,
} from '../common/pagination/paginated';
import { escapeLike } from '../common/utils/text';
import { PrismaService } from '../prisma/prisma.service';
import { ListProductsQueryDto } from './dto/list-products-query.dto';
import {
  PRODUCT_INCLUDE,
  ProductResponse,
  ProductWithCatalog,
  toProductResponse,
} from './products.mapper';

/** Read side of products. Every read filters out soft-deleted rows (deletedAt: null). */
@Injectable()
export class ProductsQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly errors: ErrorService,
  ) {}

  async findAll(
    query: ListProductsQueryDto,
  ): Promise<Paginated<ProductResponse>> {
    try {
      const { categoryCode, subCategoryCode } = query;
      const search = query.search && escapeLike(query.search);
      const where: Prisma.ProductWhereInput = {
        deletedAt: null,
        ...(search && {
          OR: [
            { upcCode: { contains: search } },
            { upcDescription: { contains: search, mode: 'insensitive' } },
          ],
        }),
        ...(categoryCode && {
          subCategory: { category: { code: categoryCode } },
        }),
        ...(subCategoryCode && { subCategory: { code: subCategoryCode } }),
      };
      // Both filters target subCategory: merge them instead of letting the
      // second spread overwrite the first.
      if (categoryCode && subCategoryCode) {
        where.subCategory = {
          code: subCategoryCode,
          category: { code: categoryCode },
        };
      }
      const [data, total] = await this.prisma.$transaction([
        this.prisma.product.findMany({
          where,
          include: PRODUCT_INCLUDE,
          orderBy: { id: 'asc' },
          ...pageWindow(query),
        }),
        this.prisma.product.count({ where }),
      ]);
      return toPaginated([data, total], query, toProductResponse);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Active product with its subcategory and category, or 404. */
  async findById(id: number): Promise<ProductWithCatalog> {
    try {
      const product = await this.prisma.product.findFirst({
        where: { id, deletedAt: null },
        include: PRODUCT_INCLUDE,
      });
      if (!product) this.errors.notFound(`El producto con id ${id} no existe`);
      return product;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Active product with this UPC, or null. */
  async findActiveByUpc(upcCode: string): Promise<Product | null> {
    try {
      return await this.prisma.product.findFirst({
        where: { upcCode, deletedAt: null },
      });
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
