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
import { toIsoSeconds } from '../utils/date';

const UNEXPECTED_ERROR_MESSAGE = 'Ocurrió un error inesperado';

/** Extracts the message from an HttpException (a string, or a list when it comes from ValidationPipe). */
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

/** An object response body that carries its own fields instead of a `message`. */
const isStructuredBody = (body: unknown): body is Record<string, unknown> =>
  typeof body === 'object' && body !== null && !('message' in body);

/**
 * Single place where errors are turned into HTTP responses:
 * - HttpException → its own status and message.
 * - Anything else → 500 with a generic message and a correlationId; the stack
 *   only goes to the log (tagged with that correlationId), never to the response.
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
      const body = exception.getResponse();
      // A structured payload without `message` (e.g. the terminus health
      // result: status / info / error / details) keeps its fields, so a 503
      // still tells which dependency is down.
      const payload = isStructuredBody(body)
        ? body
        : { message: httpExceptionMessage(exception) };
      response
        .status(statusCode)
        .json({ statusCode, ...payload, path, timestamp });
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
