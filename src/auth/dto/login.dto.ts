import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @IsString({ message: 'username es obligatorio' })
  @IsNotEmpty({ message: 'username es obligatorio' })
  username: string;

  @IsString({ message: 'password es obligatorio' })
  @IsNotEmpty({ message: 'password es obligatorio' })
  password: string;
}
