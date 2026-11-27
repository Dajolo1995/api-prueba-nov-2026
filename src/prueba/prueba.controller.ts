import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { PruebaService } from './prueba.service';

@Controller('api')
export class PruebaController {
  constructor(private readonly pruebaService: PruebaService) {}

  @Public()
  @Get('prueba')
  getPrueba(): string {
    return this.pruebaService.getMessage();
  }
}
