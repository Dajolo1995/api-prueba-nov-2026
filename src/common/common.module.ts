import { Global, Module } from '@nestjs/common';
import { ErrorService } from './errors/error.service';

/** Servicios transversales disponibles en toda la app sin importarlos en cada módulo. */
@Global()
@Module({
  providers: [ErrorService],
  exports: [ErrorService],
})
export class CommonModule {}
