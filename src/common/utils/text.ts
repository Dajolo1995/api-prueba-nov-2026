import type { TransformFnParams } from 'class-transformer';

/**
 * Escapes LIKE wildcards so user input is matched literally. Prisma's
 * `contains` does not escape % and _ itself (a search for "%" would match
 * every row); Postgres uses backslash as the default LIKE escape character.
 */
export const escapeLike = (text: string): string =>
  text.replace(/[\\%_]/g, '\\$&');

/** class-transformer helpers: only strings are changed, anything else is left for the validators. */
export const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

export const trimUpper = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export const trimLower = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** Trims and turns an empty string into null. */
export const trimToNull = ({ value }: TransformFnParams): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

/** Trims and turns an empty string into undefined (optional query filters). */
export const trimToUndefined = ({ value }: TransformFnParams): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};
