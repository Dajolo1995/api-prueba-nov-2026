import { Injectable } from '@nestjs/common';
import { ErrorService } from '../common/errors/error.service';

@Injectable()
export class PruebaService {
  constructor(private readonly errors: ErrorService) {}

  getMessage(): string {
    try {
      return 'Hello world';
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
