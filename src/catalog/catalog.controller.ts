import { Controller, Get, Param } from '@nestjs/common';
import { RequirePermissions } from '../auth/decorators/require-permissions.decorator';
import { CATALOG_READ } from '../roles/permissions';
import { CatalogQueryService } from './catalog-query.service';
import { CatalogItemResponse } from './catalog.mapper';

@Controller('categories')
@RequirePermissions(CATALOG_READ)
export class CatalogController {
  constructor(private readonly catalogQuery: CatalogQueryService) {}

  @Get()
  findCategories(): Promise<CatalogItemResponse[]> {
    return this.catalogQuery.findCategories();
  }

  /** Codes are stored upper-case; the param is normalized so "beb" works too. */
  @Get(':code/subcategories')
  findSubCategories(
    @Param('code') code: string,
  ): Promise<CatalogItemResponse[]> {
    return this.catalogQuery.findSubCategories(code.trim().toUpperCase());
  }
}
