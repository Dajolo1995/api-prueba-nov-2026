import { Module } from '@nestjs/common';
import { SeedService } from './seed.service';

/** Initial data load. Uses the global DataSource, ConfigService and ErrorService. */
@Module({
  providers: [SeedService],
  exports: [SeedService],
})
export class SeedModule {}
