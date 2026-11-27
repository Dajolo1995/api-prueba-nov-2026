/** ISO 8601 in UTC without milliseconds: YYYY-MM-DDTHH:mm:ssZ */
export const toIsoSeconds = (date: Date): string =>
  date.toISOString().replace(/\.\d{3}Z$/, 'Z');

/** Same as toIsoSeconds, keeping null for missing dates. */
export const toIsoSecondsOrNull = (date: Date | null): string | null =>
  date ? toIsoSeconds(date) : null;
