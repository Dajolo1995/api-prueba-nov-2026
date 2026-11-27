import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { Request, Response } from 'express';

const UNEXPECTED_ERROR_MESSAGE = 'Ocurrió un error inesperado';

/** ISO 8601 en UTC sin milisegundos: YYYY-MM-DDTHH:mm:ssZ */
const toIsoSeconds = (date: Date): string =>
  date.toISOString().replace(/\.\d{3}Z$/, 'Z');

/** Obtiene el mensaje de una HttpException (texto, o lista si viene del ValidationPipe). */
const httpExceptionMessage = (exception: HttpException): string | string[] => {
  const body = exception.getResponse();
  if (typeof body === 'string') return body;
  if (typeof body === 'object' && body !== null && 'message' in body) {
    const { message } = body as { message: unknown };
    if (typeof message === 'string' || Array.isArray(message)) {
      return message as string | string[];
    }
  }
  return exception.message;
};

/**
 * Punto único donde se manejan los errores:
 * - HttpException → su propio status y mensaje.
 * - Cualquier otro → 500 con mensaje genérico y correlationId; el stack solo
 *   va al log (con ese correlationId), nunca a la respuesta.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const path = request.originalUrl ?? request.url;
    const timestamp = toIsoSeconds(new Date());

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      response.status(statusCode).json({
        statusCode,
        message: httpExceptionMessage(exception),
        path,
        timestamp,
      });
      return;
    }

    const correlationId = randomUUID();
    const stack =
      exception instanceof Error ? exception.stack : String(exception);
    this.logger.error(
      `[${correlationId}] ${request.method} ${path} → error no controlado`,
      stack,
    );

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: UNEXPECTED_ERROR_MESSAGE,
      correlationId,
      path,
      timestamp,
    });
  }
}
