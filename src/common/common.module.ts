import { Global, Module } from '@nestjs/common';
import { ErrorService } from './errors/error.service';

/** Cross-cutting services available app-wide without importing this module everywhere. */
@Global()
@Module({
  providers: [ErrorService],
  exports: [ErrorService],
})
export class CommonModule {}
