import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { PruebaService } from './prueba.service';

@Controller('api')
export class PruebaController {
  constructor(private readonly pruebaService: PruebaService) {}

  @Get('prueba')
  getPrueba(): string {
    return this.pruebaService.getMessage();
  }

  /** TEMPORAL: prueba las respuestas de error. Se borra en el próximo módulo. */
  @Get('prueba/error/:status')
  getError(@Param('status', ParseIntPipe) status: number): never {
    return this.pruebaService.simulateError(status);
  }
}
