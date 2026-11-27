import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto';
import { trimToUndefined } from '../../common/utils/text';

const upperOrUndefined = (params: Parameters<typeof trimToUndefined>[0]) => {
  const value = trimToUndefined(params);
  return typeof value === 'string' ? value.toUpperCase() : value;
};

export class ListProductsQueryDto extends PaginationQueryDto {
  /** Case-insensitive match on UPC or description. */
  @IsOptional()
  @Transform(trimToUndefined)
  @IsString({ message: 'search debe ser texto' })
  @MaxLength(255, { message: 'search admite como máximo 255 caracteres' })
  search?: string;

  @IsOptional()
  @Transform(upperOrUndefined)
  @IsString({ message: 'categoryCode debe ser texto' })
  categoryCode?: string;

  @IsOptional()
  @Transform(upperOrUndefined)
  @IsString({ message: 'subCategoryCode debe ser texto' })
  subCategoryCode?: string;
}
