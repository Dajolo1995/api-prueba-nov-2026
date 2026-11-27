const REQUIRED_ENV_VARS = [
  'PORT',
  'DATABASE_URL',
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
] as const;

// Las variables de entorno siempre llegan como texto; cualquier otra cosa cuenta como faltante.
const isBlank = (value: unknown): boolean =>
  typeof value !== 'string' || value.trim() === '';

/**
 * Valida las variables de entorno al arrancar. Si falta alguna, la app no
 * arranca y el error dice cuáles faltan.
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

  // Se devuelve el objeto completo (no solo las obligatorias) para que
  // ConfigService siga sirviendo las opcionales, como CSV_PATH.
  return { ...config, PORT: port };
};
