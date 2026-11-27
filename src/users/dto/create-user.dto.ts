import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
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

export class CreateUserDto {
  @Transform(trimLower)
  @IsString({ message: 'username es obligatorio' })
  @IsNotEmpty({ message: 'username es obligatorio' })
  @IsEmail({}, { message: USERNAME_MESSAGE })
  @MaxLength(150, { message: 'username admite como máximo 150 caracteres' })
  username: string;

  @IsString({ message: PASSWORD_MESSAGE })
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  password: string;

  @Transform(trimLower)
  @IsString({ message: 'roleCode es obligatorio' })
  @IsNotEmpty({ message: 'roleCode es obligatorio' })
  roleCode: string;
}
