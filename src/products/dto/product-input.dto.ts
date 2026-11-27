import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { trimToNull, trimUpper } from '../../common/utils/text';

const UPC_MESSAGE =
  'upcCode es obligatorio y debe tener exactamente 12 dígitos';

/**
 * Body of POST and PUT /products. Audit fields (dateAdded, updatedDate,
 * addedBy, modifiedBy) and anything like "token" are not declared, so the
 * global ValidationPipe (whitelist) strips them: the server sets the audit
 * fields from the authenticated user.
 */
export class ProductInputDto {
  /** Text, not a number, so leading zeros survive (e.g. 010433218194). */
  @IsString({ message: UPC_MESSAGE })
  @Matches(/^\d{12}$/, { message: UPC_MESSAGE })
  upcCode: string;

  @Transform(trimUpper)
  @IsString({ message: 'categoryCode es obligatorio' })
  @IsNotEmpty({ message: 'categoryCode es obligatorio' })
  categoryCode: string;

  @Transform(trimUpper)
  @IsString({ message: 'subCategoryCode es obligatorio' })
  @IsNotEmpty({ message: 'subCategoryCode es obligatorio' })
  subCategoryCode: string;

  /** Optional; trimmed, and an empty value is stored as null. */
  @IsOptional()
  @Transform(trimToNull)
  @IsString({ message: 'upcDescription debe ser texto' })
  @MaxLength(255, {
    message: 'upcDescription admite como máximo 255 caracteres',
  })
  upcDescription?: string | null;
}
