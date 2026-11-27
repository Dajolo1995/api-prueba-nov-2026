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

/** Código de Postgres para violación de restricción UNIQUE. */
export const PG_UNIQUE_VIOLATION = '23505';

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof QueryFailedError &&
  (error.driverError as { code?: unknown } | undefined)?.code ===
    PG_UNIQUE_VIOLATION;

/**
 * Punto único para lanzar errores HTTP desde cualquier servicio: basta con
 * llamar al método del status con el mensaje.
 * Todos los métodos lanzan y devuelven `never`, así TypeScript sabe que el
 * código siguiente no se ejecuta.
 * El formato de la respuesta ({ statusCode, message, path, timestamp }) lo
 * arma AllExceptionsFilter, no este servicio.
 */
@Injectable()
export class ErrorService {
  readonly badRequest = (message: string | string[]): never => {
    throw new BadRequestException(message);
  };

  readonly unauthorized = (message = 'No autorizado'): never => {
    throw new UnauthorizedException(message);
  };

  readonly forbidden = (
    message = 'No tienes permisos para realizar esta acción',
  ): never => {
    throw new ForbiddenException(message);
  };

  readonly notFound = (message: string): never => {
    throw new NotFoundException(message);
  };

  readonly methodNotAllowed = (message: string): never => {
    throw new HttpException(message, HttpStatus.METHOD_NOT_ALLOWED);
  };

  readonly conflict = (message: string): never => {
    throw new ConflictException(message);
  };

  /**
   * Para usar en los catch:
   * - HttpException → se relanza tal cual.
   * - Violación de UNIQUE en Postgres (23505) → 409 "El registro ya existe".
   * - Cualquier otro error → se relanza sin tocar; AllExceptionsFilter lo
   *   convierte en 500 con correlationId.
   */
  readonly handle = (error: unknown): never => {
    if (error instanceof HttpException) throw error;
    if (isUniqueViolation(error)) return this.conflict('El registro ya existe');
    throw error;
  };
}
