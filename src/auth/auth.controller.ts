import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { ErrorService } from '../common/errors/error.service';
import { toMeResponse, type MeResponse } from './auth.mapper';
import { AuthService } from './auth.service';
import type { AuthenticatedUser } from './authenticated-user';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly errors: ErrorService,
  ) {}

  /** Credentials go in the body: never in the URL, where logs and history keep them. */
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<{ accessToken: string }> {
    return this.auth.login(dto);
  }

  @Public()
  @Get('login')
  loginWithGet(): never {
    this.errors.methodNotAllowed(
      'El login es POST /auth/login con { username, password } en el body. No se aceptan credenciales en la URL.',
    );
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): MeResponse {
    return toMeResponse(user);
  }
}
