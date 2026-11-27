import { Transform } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { trim } from '../../common/utils/text';
import type { Permission } from '../permissions';
import { IsKnownPermissions } from './known-permissions.validator';

export class CreateRoleDto {
  @Transform(trim)
  @IsString({ message: 'code es obligatorio' })
  @Matches(/^[a-z0-9_]{2,30}$/, {
    message:
      'code es obligatorio y debe tener entre 2 y 30 caracteres: letras minúsculas, números o guion bajo',
  })
  code: string;

  @Transform(trim)
  @IsString({ message: 'name es obligatorio' })
  @IsNotEmpty({ message: 'name es obligatorio' })
  @MaxLength(100, { message: 'name admite como máximo 100 caracteres' })
  name: string;

  @IsInt({ message: 'weight debe ser un número entero mayor o igual a 1' })
  @Min(1, { message: 'weight debe ser un número entero mayor o igual a 1' })
  weight: number;

  @IsArray({ message: 'permissions debe ser una lista de permisos' })
  @IsKnownPermissions()
  permissions: Permission[];
}
