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
import { Prisma } from '@prisma/client';

/** Prisma: unique constraint violation (also raised by the partial unique indexes). */
export const PRISMA_UNIQUE_VIOLATION = 'P2002';
/** Prisma: the record an update/delete targets does not exist. */
export const PRISMA_RECORD_NOT_FOUND = 'P2025';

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
   * - Prisma P2002 (unique violation) → 409 "El registro ya existe".
   * - Prisma P2025 (record to update not found) → 404 "El registro no existe".
   * - Anything else → rethrown untouched; AllExceptionsFilter turns it into a
   *   500 with a correlationId.
   */
  handle(error: unknown): never {
    if (error instanceof HttpException) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === PRISMA_UNIQUE_VIOLATION) {
        this.conflict('El registro ya existe');
      }
      if (error.code === PRISMA_RECORD_NOT_FOUND) {
        this.notFound('El registro no existe');
      }
    }
    throw error;
  }
}
