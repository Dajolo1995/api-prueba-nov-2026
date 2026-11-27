import type { ExecutionContext } from '@nestjs/common';

/** Minimal ExecutionContext for guard tests. */
export const httpContext = (request: object): ExecutionContext =>
  ({
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

/** Runs a promise and returns what it rejected with (fails if it resolves). */
export const rejection = async (
  promise: Promise<unknown>,
): Promise<unknown> => {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Expected the promise to reject');
};
