import { Injectable } from '@nestjs/common';

@Injectable()
export class PruebaService {
  readonly getMessage = (): string => 'Hello world';
}
