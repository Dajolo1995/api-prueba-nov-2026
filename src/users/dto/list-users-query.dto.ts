import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto';
import { trimToUndefined } from '../../common/utils/text';

export class ListUsersQueryDto extends PaginationQueryDto {
  /** Case-insensitive match on username. */
  @IsOptional()
  @Transform(trimToUndefined)
  @IsString({ message: 'search debe ser texto' })
  @MaxLength(150, { message: 'search admite como máximo 150 caracteres' })
  search?: string;

  @IsOptional()
  @Transform(trimToUndefined)
  @IsString({ message: 'roleCode debe ser texto' })
  roleCode?: string;
}
