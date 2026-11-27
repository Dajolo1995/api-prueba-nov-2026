import { HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { PrismaHealthIndicator, TerminusModule } from '@nestjs/terminus';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { HealthController } from './health.controller';

type DatabaseStatus = 'up' | 'down';

describe('HealthController', () => {
  /** pingCheck(...).withTimeout(...) resolves the indicator result, as terminus does. */
  const pingResult = jest.fn<Promise<object>, []>();
  const prismaHealth = {
    pingCheck: jest.fn(() => ({ withTimeout: () => pingResult() })),
  };

  const indicatorReturns = (status: DatabaseStatus): void => {
    pingResult.mockResolvedValue({
      database:
        status === 'up'
          ? { status: 'up' }
          : { status: 'down', message: 'Connection refused' },
    });
  };

  let controller: HealthController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      imports: [TerminusModule.forRoot({ logger: false })],
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: {} }],
    })
      .overrideProvider(PrismaHealthIndicator)
      .useValue(prismaHealth)
      .compile();
    controller = moduleRef.get(HealthController);
  });

  it('reports ok with the database up', async () => {
    indicatorReturns('up');

    await expect(controller.check()).resolves.toMatchObject({
      status: 'ok',
      info: { database: { status: 'up' } },
      details: { database: { status: 'up' } },
    });
    expect(prismaHealth.pingCheck).toHaveBeenCalledWith('database', {});
  });

  it('throws the 503 from terminus with the database down', async () => {
    indicatorReturns('down');

    const error = await controller.check().then(
      () => undefined,
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    const exception = error as ServiceUnavailableException;
    expect(exception.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(exception.getResponse()).toMatchObject({
      status: 'error',
      error: { database: { status: 'down' } },
    });
    // The raw driver error is logged, never returned by this public endpoint.
    expect(JSON.stringify(exception.getResponse())).not.toContain(
      'Connection refused',
    );
  });
});
