import { join } from 'path';
import type { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * Migration files next to the running code: compiled .js under dist/ for the
 * app, .ts under src/ when running through ts-node (e.g. yarn db:seed).
 * The extension is picked explicitly because dist/ also holds .d.ts files that
 * a "*.{ts,js}" glob would wrongly load.
 */
const MIGRATIONS_GLOB = join(
  __dirname,
  '..',
  'database',
  'migrations',
  __filename.endsWith('.ts') ? '*.ts' : '*.js',
);

/**
 * Single source of TypeORM options, built from ConfigService.
 * Used by TypeOrmModule.forRootAsync in AppModule. Pending migrations run
 * automatically on startup; synchronize stays off.
 */
export const typeOrmConfigFactory = (
  config: ConfigService,
): TypeOrmModuleOptions => ({
  type: 'postgres',
  url: config.getOrThrow<string>('DATABASE_URL'),
  synchronize: false,
  autoLoadEntities: true,
  migrations: [MIGRATIONS_GLOB],
  migrationsRun: true,
});
