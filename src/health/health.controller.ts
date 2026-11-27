import { Controller, Get, Logger } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckResult,
  HealthCheckService,
  HealthIndicatorResult,
  PrismaHealthIndicator,
} from '@nestjs/terminus';
import { Public } from '../auth/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

/** Max time the database ping may take before it is reported as down. */
const DB_PING_TIMEOUT_MS = 1500;

/**
 * HU-E2: API and database status, also used as the Docker healthcheck.
 * 200 { status: 'ok', info: { database: { status: 'up' } } } when the database
 * answers; terminus throws a 503 with status 'error' when it does not.
 */
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly health: HealthCheckService,
    private readonly prismaHealth: PrismaHealthIndicator,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Get()
  @HealthCheck()
  check(): Promise<HealthCheckResult> {
    return this.health.check([() => this.pingDatabase()]);
  }

  /**
   * terminus' Prisma ping (SELECT 1). When it fails, the raw driver error goes
   * to the log only: this endpoint is public, so the response keeps just the
   * status, the Prisma error code and the response time.
   */
  private async pingDatabase(): Promise<HealthIndicatorResult<'database'>> {
    const result = await this.prismaHealth
      .pingCheck('database', this.prisma)
      .withTimeout(DB_PING_TIMEOUT_MS);
    const { message, ...database } = result.database as {
      status: 'up' | 'down';
      message?: unknown;
      [key: string]: unknown;
    };
    if (database.status === 'down') {
      // Prisma messages span several lines; keep the log entry on one.
      const reason = String(message).replace(/\s+/g, ' ').trim();
      this.logger.warn(`Database health check failed: ${reason}`);
    }
    return { database };
  }
}
