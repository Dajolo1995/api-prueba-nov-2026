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
 * Validates the environment variables at startup. If one is missing, the app
 * doesn't start and the error lists which ones are missing.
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

  // Return the full object (not just the required variables) so that
  // ConfigService keeps serving the optional ones, such as CSV_PATH.
  return { ...config, PORT: port };
};
