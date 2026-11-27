import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';

/** Postgres error code for a UNIQUE constraint violation. */
export const PG_UNIQUE_VIOLATION = '23505';

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof QueryFailedError &&
  (error.driverError as { code?: unknown } | undefined)?.code ===
    PG_UNIQUE_VIOLATION;

/**
 * Single entry point for throwing HTTP errors from any service: call the
 * method for the status with the message.
 * Every method throws and returns `never`. They are regular methods (not arrow
 * properties) so TypeScript narrows types after a call, e.g.
 * `if (!user) this.errors.notFound(...)` leaves `user` non-null afterwards.
 * The response shape ({ statusCode, message, path, timestamp }) is built by
 * AllExceptionsFilter, not by this service.
 */
@Injectable()
export class ErrorService {
  badRequest(message: string | string[]): never {
    throw new BadRequestException(message);
  }

  unauthorized(message = 'No autorizado'): never {
    throw new UnauthorizedException(message);
  }

  forbidden(message = 'No tienes permisos para realizar esta acción'): never {
    throw new ForbiddenException(message);
  }

  notFound(message: string): never {
    throw new NotFoundException(message);
  }

  methodNotAllowed(message: string): never {
    throw new HttpException(message, HttpStatus.METHOD_NOT_ALLOWED);
  }

  conflict(message: string): never {
    throw new ConflictException(message);
  }

  /**
   * For use in catch blocks:
   * - HttpException → rethrown as is.
   * - Postgres UNIQUE violation (23505) → 409 "El registro ya existe".
   * - Anything else → rethrown untouched; AllExceptionsFilter turns it into a
   *   500 with a correlationId.
   */
  handle(error: unknown): never {
    if (error instanceof HttpException) throw error;
    if (isUniqueViolation(error)) this.conflict('El registro ya existe');
    throw error;
  }
}
