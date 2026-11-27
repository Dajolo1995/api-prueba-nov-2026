import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { ProductsCommandService } from './products-command.service';
import { ProductsController } from './products.controller';
import { ProductsQueryService } from './products-query.service';

@Module({
  imports: [CatalogModule],
  controllers: [ProductsController],
  providers: [ProductsQueryService, ProductsCommandService],
})
export class ProductsModule {}
