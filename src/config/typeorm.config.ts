import type { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * Single source of TypeORM options, built from ConfigService.
 * TypeOrmModule.forRootAsync uses it in AppModule.
 */
export const typeOrmConfigFactory = (
  config: ConfigService,
): TypeOrmModuleOptions => ({
  type: 'postgres',
  url: config.getOrThrow<string>('DATABASE_URL'),
  synchronize: false,
  autoLoadEntities: true,
  migrationsRun: false,
});
