import { Transform } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { trim } from '../../common/utils/text';
import type { Permission } from '../permissions';
import { IsKnownPermissions } from './known-permissions.validator';

/** Same rules as CreateRoleDto, all optional. code is not editable (it is stripped if sent). */
export class UpdateRoleDto {
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'name debe ser texto' })
  @IsNotEmpty({ message: 'name no puede estar vacío' })
  @MaxLength(100, { message: 'name admite como máximo 100 caracteres' })
  name?: string;

  @IsOptional()
  @IsInt({ message: 'weight debe ser un número entero mayor o igual a 1' })
  @Min(1, { message: 'weight debe ser un número entero mayor o igual a 1' })
  weight?: number;

  @IsOptional()
  @IsArray({ message: 'permissions debe ser una lista de permisos' })
  @IsKnownPermissions()
  permissions?: Permission[];
}
