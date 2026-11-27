import { Injectable } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import {
  ErrorService,
  PG_UNIQUE_VIOLATION,
} from '../common/errors/error.service';

@Injectable()
export class PruebaService {
  constructor(private readonly errors: ErrorService) {}

  readonly getMessage = (): string => 'Hello world';

  /**
   * TEMPORAL: solo para probar las respuestas de error. Se borra en el próximo módulo.
   * Lanza el error correspondiente al status usando ErrorService.
   */
  readonly simulateError = (status: number): never => {
    switch (status) {
      case 400:
        return this.errors.badRequest('Solicitud inválida (ejemplo)');
      case 401:
        return this.errors.unauthorized();
      case 403:
        return this.errors.forbidden();
      case 404:
        return this.errors.notFound('Recurso no encontrado (ejemplo)');
      case 405:
        return this.errors.methodNotAllowed('Método no permitido (ejemplo)');
      case 409:
        // Simula la violación de UNIQUE que devolvería Postgres.
        return this.errors.handle(
          new QueryFailedError(
            'INSERT INTO ejemplo ...',
            [],
            Object.assign(new Error('duplicate key value'), {
              code: PG_UNIQUE_VIOLATION,
            }),
          ),
        );
      case 500:
        return this.errors.handle(new Error('fallo simulado'));
      default:
        return this.errors.badRequest(
          `Status no soportado: ${status}. Usa 400, 401, 403, 404, 405, 409 o 500`,
        );
    }
  };
}
