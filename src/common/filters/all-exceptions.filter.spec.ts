import {
  ArgumentsHost,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

/** Runs the filter and returns the status and JSON body it sent. */
const respond = (
  exception: unknown,
): { status: number; body: Record<string, unknown> } => {
  const sent = { status: 0, body: {} as Record<string, unknown> };
  const response = {
    status: (code: number) => {
      sent.status = code;
      return response;
    },
    json: (body: Record<string, unknown>) => {
      sent.body = body;
    },
  };
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', originalUrl: '/health' }),
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return sent;
};

const ISO_SECONDS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

describe('AllExceptionsFilter', () => {
  it('formats an HttpException as { statusCode, message, path, timestamp }', () => {
    const { status, body } = respond(new NotFoundException('No existe'));

    expect(status).toBe(404);
    expect(body).toEqual({
      statusCode: 404,
      message: 'No existe',
      path: '/health',
      timestamp: expect.stringMatching(ISO_SECONDS) as unknown,
    });
  });

  it('keeps the fields of a structured body without message (terminus 503)', () => {
    const health = {
      status: 'error',
      info: {},
      error: { database: { status: 'down' } },
      details: { database: { status: 'down' } },
    };

    const { status, body } = respond(new ServiceUnavailableException(health));

    expect(status).toBe(503);
    expect(body).toMatchObject({ statusCode: 503, ...health, path: '/health' });
    expect(body).not.toHaveProperty('message');
  });

  it('hides unexpected errors behind a 500 with a correlationId', () => {
    const { status, body } = respond(new Error('secreto interno'));

    expect(status).toBe(500);
    expect(body).toMatchObject({
      statusCode: 500,
      message: 'Ocurrió un error inesperado',
      correlationId: expect.any(String) as unknown,
    });
    expect(JSON.stringify(body)).not.toContain('secreto interno');
  });
});
