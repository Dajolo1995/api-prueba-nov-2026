import { ArgumentMetadata, Injectable, ParseIntPipe } from '@nestjs/common';
import { ErrorService } from '../errors/error.service';

const ID_MESSAGE = 'El id debe ser un número entero';
/** Largest value of a Postgres INT/SERIAL column. */
const MAX_ID = 2_147_483_647;

/**
 * ParseIntPipe for :id params that answers 400 "El id debe ser un número
 * entero" through ErrorService. It also rejects ids outside 1..INT max, which
 * would otherwise reach Postgres and fail as a 500.
 */
@Injectable()
export class ParseIdPipe extends ParseIntPipe {
  constructor(private readonly errors: ErrorService) {
    super({ exceptionFactory: () => errors.badRequest(ID_MESSAGE) });
  }

  async transform(value: string, metadata: ArgumentMetadata): Promise<number> {
    const id = await super.transform(value, metadata);
    if (typeof id !== 'number' || id < 1 || id > MAX_ID) {
      this.errors.badRequest(ID_MESSAGE);
    }
    return id;
  }
}
