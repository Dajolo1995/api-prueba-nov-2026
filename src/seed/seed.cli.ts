import './seed-cli.env';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { SeedService } from './seed.service';

/** Manual load: `yarn db:seed` (or `yarn seed` from the host through Docker). */
const main = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    await app.get(SeedService).run();
  } finally {
    await app.close();
  }
};

main().catch((error: unknown) => {
  Logger.error(
    error instanceof Error ? (error.stack ?? error.message) : String(error),
    'SeedCli',
  );
  process.exitCode = 1;
});
