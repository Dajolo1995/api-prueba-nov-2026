import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/require-permissions.decorator';
import { ErrorService } from '../common/errors/error.service';
import { Paginated } from '../common/pagination/paginated';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import {
  PRODUCTS_CREATE,
  PRODUCTS_DELETE,
  PRODUCTS_READ,
  PRODUCTS_UPDATE,
} from '../roles/permissions';
import { ListProductsQueryDto } from './dto/list-products-query.dto';
import { ProductInputDto } from './dto/product-input.dto';
import { ProductsCommandService } from './products-command.service';
import { ProductsQueryService } from './products-query.service';
import { ProductResponse, toProductResponse } from './products.mapper';

@Controller('products')
export class ProductsController {
  constructor(
    private readonly productsQuery: ProductsQueryService,
    private readonly productsCommand: ProductsCommandService,
    private readonly errors: ErrorService,
  ) {}

  @Get()
  @RequirePermissions(PRODUCTS_READ)
  findAll(
    @Query() query: ListProductsQueryDto,
  ): Promise<Paginated<ProductResponse>> {
    return this.productsQuery.findAll(query);
  }

  @Get(':id')
  @RequirePermissions(PRODUCTS_READ)
  async findById(
    @Param('id', ParseIdPipe) id: number,
  ): Promise<ProductResponse> {
    return toProductResponse(await this.productsQuery.findById(id));
  }

  /** A GET must never change data: deleting is DELETE /products/:id. */
  @Get(':id/delete')
  deleteWithGet(): never {
    this.errors.methodNotAllowed(
      'Para eliminar usa DELETE /products/:id. Un GET no debe modificar datos.',
    );
  }

  @Post()
  @RequirePermissions(PRODUCTS_CREATE)
  create(
    @Body() dto: ProductInputDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return this.productsCommand.create(dto, user);
  }

  @Put(':id')
  @RequirePermissions(PRODUCTS_UPDATE)
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: ProductInputDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return this.productsCommand.update(id, dto, user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(PRODUCTS_DELETE)
  remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    return this.productsCommand.remove(id);
  }
}
