import { Controller, Get } from '@nestjs/common';
import { PruebaService } from './prueba.service';

@Controller('api')
export class PruebaController {
  constructor(private readonly pruebaService: PruebaService) {}

  @Get('prueba')
  getPrueba(): string {
    return this.pruebaService.getMessage();
  }
}
