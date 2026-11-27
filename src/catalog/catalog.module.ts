import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller';
import { CatalogQueryService } from './catalog-query.service';

@Module({
  controllers: [CatalogController],
  providers: [CatalogQueryService],
  exports: [CatalogQueryService],
})
export class CatalogModule {}
