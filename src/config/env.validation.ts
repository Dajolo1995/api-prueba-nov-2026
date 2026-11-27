const REQUIRED_ENV_VARS = [
  'PORT',
  'DATABASE_URL',
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
] as const;

// Environment variables always arrive as strings; anything else counts as missing.
const isBlank = (value: unknown): boolean =>
  typeof value !== 'string' || value.trim() === '';

/**
 * Validates environment variables at startup. If any is missing, the app
 * does not start and the error lists which ones.
 */
export const validateEnv = (
  config: Record<string, unknown>,
): Record<string, unknown> => {
  const missing = REQUIRED_ENV_VARS.filter((key) => isBlank(config[key]));
  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno obligatorias: ${missing.join(', ')}`,
    );
  }

  const port = Number(config.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `PORT debe ser un entero entre 1 y 65535 (recibido: "${String(config.PORT)}")`,
    );
  }

  // Same format jsonwebtoken accepts: a number of seconds or a number with a unit (24h, 30m, 7d).
  const expiresIn = String(config.JWT_EXPIRES_IN).trim();
  if (!/^\d+\s*(ms|s|m|h|d|w|y)?$/i.test(expiresIn)) {
    throw new Error(
      `JWT_EXPIRES_IN debe ser un número de segundos o un número con unidad, p. ej. 24h, 30m o 7d (recibido: "${expiresIn}")`,
    );
  }

  // Return the whole object (not just the required keys) so ConfigService
  // keeps serving optional variables such as CSV_PATH.
  return { ...config, PORT: port };
};
