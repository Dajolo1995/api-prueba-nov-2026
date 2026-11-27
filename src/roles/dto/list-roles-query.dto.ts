import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto';
import { trimToUndefined } from '../../common/utils/text';

export class ListRolesQueryDto extends PaginationQueryDto {
  /** Case-insensitive match on code or name. */
  @IsOptional()
  @Transform(trimToUndefined)
  @IsString({ message: 'search debe ser texto' })
  @MaxLength(100, { message: 'search admite como máximo 100 caracteres' })
  search?: string;
}
