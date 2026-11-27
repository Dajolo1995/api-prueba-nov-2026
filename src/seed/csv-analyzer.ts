/**
 * Pure analysis of the products CSV (no database access).
 *
 * Every data row ends up in exactly one bucket — valid, rejected, duplicates
 * or conflicts — so totalRows always equals the sum of the four. Warnings are
 * extra notes on rows that ARE loaded.
 *
 * Rules, applied in this order:
 *  a) Unexpected header → throws; nothing is loaded.
 *  b) Reject: column count != 9; UpcCode not exactly 12 digits (never
 *     auto-fixed); empty CategoryCode or SubCategoryCode; subcategory used
 *     under a category other than its owner (the category it appears with
 *     most often in the file).
 *  c) Normalize with a warning: trim every field; category and subcategory
 *     codes to upper case.
 *  d) Warn but load: date not strict ISO 8601 UTC or impossible (stored as
 *     null); UpdatedDate earlier than DateAdded (loaded as is); empty
 *     UpcDescription (stored as null).
 *  e) Duplicates by UpcCode among valid rows: identical row → exact duplicate
 *     (skipped); same UPC with different data → conflict, the row with the
 *     most recent UpdatedDate is kept.
 *
 * User-facing reasons are in Spanish because they end up in the load report.
 */

export const EXPECTED_HEADER = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

const COLUMN_COUNT = EXPECTED_HEADER.length;
const UPC_PATTERN = /^\d{12}$/;
const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const SCIENTIFIC_PATTERN = /^\d+(\.\d+)?e[+-]?\d+$/i;

const enum Col {
  Id,
  UpcDescription,
  UpcCode,
  CategoryCode,
  SubCategoryCode,
  DateAdded,
  UpdatedDate,
  AddedBy,
  ModifiedBy,
}

/** One reported row. `line` is the file line (the header is line 1). */
export interface RowIssue {
  line: number;
  sourceId: string | null;
  upcCode: string | null;
  reason: string;
}

/** A row that will be loaded, already normalized and typed. */
export interface ValidProductRow {
  line: number;
  sourceId: number | null;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: Date | null;
  updatedDate: Date | null;
  addedBy: string | null;
  modifiedBy: string | null;
}

export interface CsvAnalysis {
  totalRows: number;
  valid: ValidProductRow[];
  rejected: RowIssue[];
  duplicates: RowIssue[];
  conflicts: RowIssue[];
  warnings: RowIssue[];
  /** Category code → sorted subcategory codes, built from the valid rows. */
  categories: Record<string, string[]>;
}

/** Row that passed the per-row checks, before the file-level checks. */
interface Candidate {
  line: number;
  /** Normalized raw fields, used to detect exact duplicates. */
  fields: string[];
  row: ValidProductRow;
  warnings: string[];
}

const emptyToNull = (value: string): string | null =>
  value === '' ? null : value;

const issue = (
  line: number,
  sourceId: string | null | undefined,
  upcCode: string | null | undefined,
  reason: string,
): RowIssue => ({
  line,
  sourceId: emptyToNull(sourceId ?? ''),
  upcCode: emptyToNull(upcCode ?? ''),
  reason,
});

const byLine = (a: { line: number }, b: { line: number }): number =>
  a.line - b.line;

const describeInvalidUpc = (upc: string): string => {
  if (upc === '') return 'UpcCode vacío';
  if (/^\d+$/.test(upc)) {
    return `UpcCode "${upc}" tiene ${upc.length} dígitos; se esperaban 12 (no se completa con ceros)`;
  }
  if (SCIENTIFIC_PATTERN.test(upc)) {
    return `UpcCode "${upc}" está en notación científica (dato dañado al abrirse en Excel); no se puede recuperar`;
  }
  return `UpcCode "${upc}" contiene caracteres no numéricos; se esperaban 12 dígitos (no se corrige)`;
};

/**
 * Parses a strict ISO 8601 UTC timestamp (YYYY-MM-DDTHH:mm:ssZ).
 * The round trip through toISOString catches impossible dates such as
 * 2026-02-30, which `new Date()` would silently roll over to March 2.
 */
const parseDate = (
  column: string,
  value: string,
): { date: Date | null; warning: string | null } => {
  if (value === '') {
    return { date: null, warning: `${column} vacía; se guarda sin fecha` };
  }
  if (!ISO_UTC_PATTERN.test(value)) {
    return {
      date: null,
      warning: `${column} "${value}" no tiene formato ISO 8601 UTC (YYYY-MM-DDTHH:mm:ssZ); se guarda sin fecha`,
    };
  }
  const date = new Date(value);
  const roundTrip = Number.isNaN(date.getTime())
    ? null
    : date.toISOString().replace('.000Z', 'Z');
  if (roundTrip !== value) {
    return {
      date: null,
      warning: `${column} "${value}" no es una fecha real; se guarda sin fecha`,
    };
  }
  return { date, warning: null };
};

const assertHeader = (header: string[] | undefined): void => {
  if (!header) throw new Error('El archivo CSV está vacío');
  const actual = header.map((name) => name.trim());
  const matches =
    actual.length === COLUMN_COUNT &&
    EXPECTED_HEADER.every((name, index) => actual[index] === name);
  if (!matches) {
    throw new Error(
      `Encabezado del CSV inesperado. Se esperaba "${EXPECTED_HEADER.join(',')}" y llegó "${actual.join(',')}"`,
    );
  }
};

/** Per-row checks (rule b, except subcategory ownership) plus normalization and warnings. */
const toCandidate = (
  record: string[],
  line: number,
): { candidate: Candidate } | { rejected: RowIssue } => {
  if (record.length !== COLUMN_COUNT) {
    // Columns are shifted, so look for anything shaped like a UPC to identify the row.
    const upcLike = record
      .map((f) => f.trim())
      .find((f) => UPC_PATTERN.test(f));
    return {
      rejected: issue(
        line,
        record[Col.Id]?.trim(),
        upcLike,
        `Tiene ${record.length} columnas y se esperaban ${COLUMN_COUNT} (probable coma sin comillas en la descripción)`,
      ),
    };
  }

  const warnings: string[] = [];
  const fields = record.map((value) => value.trim());

  const trimmedColumns = EXPECTED_HEADER.filter(
    (_, index) => record[index] !== fields[index],
  );
  if (trimmedColumns.length > 0) {
    warnings.push(
      `Se quitaron espacios sobrantes en: ${trimmedColumns.join(', ')}`,
    );
  }

  const sourceIdText = fields[Col.Id];
  const upcCode = fields[Col.UpcCode];
  const reject = (reason: string) => ({
    rejected: issue(line, sourceIdText, upcCode, reason),
  });

  if (!UPC_PATTERN.test(upcCode)) return reject(describeInvalidUpc(upcCode));
  if (fields[Col.CategoryCode] === '') return reject('CategoryCode vacío');
  if (fields[Col.SubCategoryCode] === '')
    return reject('SubCategoryCode vacío');

  const uppercased: string[] = [];
  for (const col of [Col.CategoryCode, Col.SubCategoryCode]) {
    const upper = fields[col].toUpperCase();
    if (upper !== fields[col]) {
      uppercased.push(`${EXPECTED_HEADER[col]} "${fields[col]}" → "${upper}"`);
      fields[col] = upper;
    }
  }
  if (uppercased.length > 0) {
    warnings.push(`Se pasó a mayúsculas: ${uppercased.join(', ')}`);
  }

  let sourceId: number | null = null;
  if (/^\d+$/.test(sourceIdText)) {
    sourceId = Number(sourceIdText);
  } else {
    warnings.push(
      `Id "${sourceIdText}" no es un entero; se guarda sin Id de origen`,
    );
  }

  const dateAdded = parseDate('DateAdded', fields[Col.DateAdded]);
  const updatedDate = parseDate('UpdatedDate', fields[Col.UpdatedDate]);
  for (const { warning } of [dateAdded, updatedDate]) {
    if (warning) warnings.push(warning);
  }
  if (
    dateAdded.date &&
    updatedDate.date &&
    updatedDate.date.getTime() < dateAdded.date.getTime()
  ) {
    warnings.push(
      `UpdatedDate (${fields[Col.UpdatedDate]}) es anterior a DateAdded (${fields[Col.DateAdded]}); se carga tal cual`,
    );
  }

  const upcDescription = emptyToNull(fields[Col.UpcDescription]);
  if (upcDescription === null) {
    warnings.push('UpcDescription vacía; se guarda sin descripción');
  }

  return {
    candidate: {
      line,
      fields,
      warnings,
      row: {
        line,
        sourceId,
        upcCode,
        upcDescription,
        categoryCode: fields[Col.CategoryCode],
        subCategoryCode: fields[Col.SubCategoryCode],
        dateAdded: dateAdded.date,
        updatedDate: updatedDate.date,
        addedBy: emptyToNull(fields[Col.AddedBy]),
        modifiedBy: emptyToNull(fields[Col.ModifiedBy]),
      },
    },
  };
};

/**
 * Owner category of each subcategory: the one it appears with most often.
 * Ties go to the category seen first in the file.
 */
const subCategoryOwners = (
  candidates: Candidate[],
): Map<string, { owner: string; count: number; total: number }> => {
  const counts = new Map<string, Map<string, number>>();
  for (const { row } of candidates) {
    const perCategory =
      counts.get(row.subCategoryCode) ?? new Map<string, number>();
    perCategory.set(
      row.categoryCode,
      (perCategory.get(row.categoryCode) ?? 0) + 1,
    );
    counts.set(row.subCategoryCode, perCategory);
  }

  const owners = new Map<
    string,
    { owner: string; count: number; total: number }
  >();
  for (const [subCategory, perCategory] of counts) {
    let owner = '';
    let best = 0;
    let total = 0;
    for (const [category, count] of perCategory) {
      total += count;
      if (count > best) {
        owner = category;
        best = count;
      }
    }
    owners.set(subCategory, { owner, count: best, total });
  }
  return owners;
};

const updatedTime = (row: ValidProductRow): number =>
  row.updatedDate?.getTime() ?? Number.NEGATIVE_INFINITY;

/**
 * Analyzes the parsed CSV records (header included as the first record).
 * Line numbers assume one record per file line, which holds for this file
 * (no quoted line breaks; empty lines are not expected).
 */
export const analyzeRows = (records: string[][]): CsvAnalysis => {
  const [header, ...rows] = records;
  assertHeader(header);

  const rejected: RowIssue[] = [];
  const duplicates: RowIssue[] = [];
  const conflicts: RowIssue[] = [];

  // Rule b (per row) + c + d.
  const candidates: Candidate[] = [];
  rows.forEach((record, index) => {
    const result = toCandidate(record, index + 2);
    if ('rejected' in result) rejected.push(result.rejected);
    else candidates.push(result.candidate);
  });

  // Rule b (file level): subcategory under a category other than its owner.
  const owners = subCategoryOwners(candidates);
  const owned = candidates.filter(({ row, line, fields }) => {
    const { owner, count, total } = owners.get(row.subCategoryCode)!;
    if (row.categoryCode === owner) return true;
    rejected.push(
      issue(
        line,
        fields[Col.Id],
        row.upcCode,
        `La subcategoría ${row.subCategoryCode} pertenece a la categoría ${owner} (${count} de ${total} filas) y aquí aparece bajo ${row.categoryCode}`,
      ),
    );
    return false;
  });

  // Rule e: duplicates and conflicts by UpcCode.
  const kept = new Map<string, Candidate>();
  for (const candidate of owned) {
    const upc = candidate.row.upcCode;
    const current = kept.get(upc);
    if (!current) {
      kept.set(upc, candidate);
      continue;
    }
    if (current.fields.join('\u0000') === candidate.fields.join('\u0000')) {
      duplicates.push(
        issue(
          candidate.line,
          candidate.fields[Col.Id],
          upc,
          `Duplicado exacto de la línea ${current.line}; se omite`,
        ),
      );
      continue;
    }
    const [winner, loser] =
      updatedTime(candidate.row) > updatedTime(current.row)
        ? [candidate, current]
        : [current, candidate];
    kept.set(upc, winner);
    conflicts.push(
      issue(
        loser.line,
        loser.fields[Col.Id],
        upc,
        `Mismo UPC que la línea ${winner.line} (Id ${winner.fields[Col.Id]}) con datos distintos; se conserva la de UpdatedDate más reciente (${winner.fields[Col.UpdatedDate] || 'sin fecha'})`,
      ),
    );
  }

  const loaded = [...kept.values()].sort(byLine);
  const warnings = loaded.flatMap(({ line, fields, row, warnings: notes }) =>
    notes.map((reason) => issue(line, fields[Col.Id], row.upcCode, reason)),
  );

  const categories: Record<string, string[]> = {};
  for (const { row } of loaded) {
    const subs = (categories[row.categoryCode] ??= []);
    if (!subs.includes(row.subCategoryCode)) subs.push(row.subCategoryCode);
  }
  const sortedCategories = Object.fromEntries(
    Object.keys(categories)
      .sort()
      .map((code) => [code, categories[code].sort()]),
  );

  return {
    totalRows: rows.length,
    valid: loaded.map(({ row }) => row),
    rejected: rejected.sort(byLine),
    duplicates: duplicates.sort(byLine),
    conflicts: conflicts.sort(byLine),
    warnings,
    categories: sortedCategories,
  };
};
