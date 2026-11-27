import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { QueryFailedError } from 'typeorm';
import { ErrorService, PG_UNIQUE_VIOLATION } from './error.service';

/** Runs fn and returns whatever it threw (fails the test if nothing is thrown). */
const capture = (fn: () => unknown): unknown => {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('Se esperaba que la función lanzara un error');
};

/** QueryFailedError shaped like the one the pg driver produces for a given code. */
const queryFailed = (code: string): QueryFailedError =>
  new QueryFailedError(
    'INSERT INTO products ...',
    [],
    Object.assign(new Error('error del driver'), { code }),
  );

describe('ErrorService', () => {
  let errors: ErrorService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [ErrorService],
    }).compile();
    errors = moduleRef.get(ErrorService);
  });

  describe('métodos por status', () => {
    it.each([
      { method: 'badRequest', Exception: BadRequestException, status: 400 },
      { method: 'unauthorized', Exception: UnauthorizedException, status: 401 },
      { method: 'forbidden', Exception: ForbiddenException, status: 403 },
      { method: 'notFound', Exception: NotFoundException, status: 404 },
      { method: 'methodNotAllowed', Exception: HttpException, status: 405 },
      { method: 'conflict', Exception: ConflictException, status: 409 },
    ] as const)(
      '$method lanza $Exception.name con status $status y el mensaje recibido',
      ({ method, Exception, status }) => {
        const error = capture(() => errors[method]('mensaje de prueba'));

        expect(error).toBeInstanceOf(Exception);
        expect((error as HttpException).getStatus()).toBe(status);
        expect((error as HttpException).message).toBe('mensaje de prueba');
      },
    );

    it('badRequest acepta una lista de mensajes', () => {
      const error = capture(() =>
        errors.badRequest(['a', 'b']),
      ) as HttpException;

      expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
      expect(error.getResponse()).toMatchObject({ message: ['a', 'b'] });
    });
  });

  describe('mensajes por defecto', () => {
    it('unauthorized usa "No autorizado"', () => {
      const error = capture(() => errors.unauthorized()) as HttpException;
      expect(error.message).toBe('No autorizado');
    });

    it('forbidden usa "No tienes permisos para realizar esta acción"', () => {
      const error = capture(() => errors.forbidden()) as HttpException;
      expect(error.message).toBe(
        'No tienes permisos para realizar esta acción',
      );
    });
  });

  describe('handle', () => {
    it('relanza la misma HttpException', () => {
      const original = new NotFoundException('no está');
      expect(capture(() => errors.handle(original))).toBe(original);
    });

    it(`traduce QueryFailedError ${PG_UNIQUE_VIOLATION} a ConflictException`, () => {
      const error = capture(() =>
        errors.handle(queryFailed(PG_UNIQUE_VIOLATION)),
      ) as HttpException;

      expect(error).toBeInstanceOf(ConflictException);
      expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
      expect(error.message).toBe('El registro ya existe');
    });

    it('relanza sin tocar un QueryFailedError con otro código', () => {
      const original = queryFailed('23503');
      expect(capture(() => errors.handle(original))).toBe(original);
    });

    it('relanza el mismo objeto si es un Error genérico', () => {
      const original = new Error('fallo');
      expect(capture(() => errors.handle(original))).toBe(original);
    });
  });
});
