import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ErrorService } from '../../common/errors/error.service';
import { UsersQueryService } from '../../users/users-query.service';
import {
  AuthenticatedRequest,
  JwtPayload,
  toAuthenticatedUser,
} from '../authenticated-user';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

const MISSING_TOKEN = 'Falta el token de acceso';
const INVALID_TOKEN = 'Token inválido o vencido';
const BEARER = /^Bearer\s+(\S+)$/i;

/**
 * Global guard: every route needs `Authorization: Bearer <token>` unless it is
 * marked @Public(). The token is verified only with the API's JWT_SECRET and
 * HS256; any secret sent by the client (e.g. an X-Jwt-Secret header) is ignored.
 * The user and role are then loaded from the database, so a deleted user, a
 * deleted role or a permission change takes effect on the next request.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly usersQuery: UsersQueryService,
    private readonly errors: ErrorService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      const isPublic = this.reflector.getAllAndOverride<boolean>(
        IS_PUBLIC_KEY,
        [context.getHandler(), context.getClass()],
      );
      if (isPublic) return true;

      const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
      const token = BEARER.exec(request.headers.authorization ?? '')?.[1];
      if (!token) this.errors.unauthorized(MISSING_TOKEN);

      const payload = await this.verify(token);
      const user = await this.usersQuery.findActiveById(payload.sub);
      // A soft-deleted user is not found; a soft-deleted role is checked here.
      if (!user || user.role.deletedAt) this.errors.unauthorized(INVALID_TOKEN);

      request.user = toAuthenticatedUser(user);
      return true;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Bad signature, wrong algorithm, expired or malformed → the same 401. */
  private async verify(token: string): Promise<JwtPayload> {
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        algorithms: ['HS256'],
      });
      if (!Number.isInteger(payload.sub))
        this.errors.unauthorized(INVALID_TOKEN);
      return payload;
    } catch {
      this.errors.unauthorized(INVALID_TOKEN);
    }
  }
}
