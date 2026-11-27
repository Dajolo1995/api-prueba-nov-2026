import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { trimLower } from '../../common/utils/text';
import {
  PASSWORD_MESSAGE,
  PASSWORD_PATTERN,
  USERNAME_MESSAGE,
} from './user-rules';

/** Same rules as CreateUserDto, all optional. */
export class UpdateUserDto {
  @IsOptional()
  @Transform(trimLower)
  @IsString({ message: USERNAME_MESSAGE })
  @IsEmail({}, { message: USERNAME_MESSAGE })
  @MaxLength(150, { message: 'username admite como máximo 150 caracteres' })
  username?: string;

  @IsOptional()
  @IsString({ message: PASSWORD_MESSAGE })
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  password?: string;

  @IsOptional()
  @Transform(trimLower)
  @IsString({ message: 'roleCode debe ser texto' })
  @IsNotEmpty({ message: 'roleCode no puede estar vacío' })
  roleCode?: string;
}
