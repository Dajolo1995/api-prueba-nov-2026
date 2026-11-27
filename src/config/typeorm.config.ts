import type { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * Única fuente de las opciones de TypeORM, armadas desde ConfigService.
 * La usa TypeOrmModule.forRootAsync en AppModule.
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
