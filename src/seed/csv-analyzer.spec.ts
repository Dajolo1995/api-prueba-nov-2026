import { readFileSync } from 'fs';
import { join } from 'path';
import { parse } from 'csv-parse/sync';
import { analyzeRows, EXPECTED_HEADER } from './csv-analyzer';

const HEADER = [...EXPECTED_HEADER];

/** Builds a valid 9-column row; override any column by name. */
const row = (
  overrides: Partial<Record<(typeof EXPECTED_HEADER)[number], string>> = {},
): string[] => {
  const base: Record<(typeof EXPECTED_HEADER)[number], string> = {
    Id: '1',
    UpcDescription: 'Producto',
    UpcCode: '123456789012',
    CategoryCode: 'BEB',
    SubCategoryCode: 'BEB-AGU',
    DateAdded: '2026-01-01T10:00:00Z',
    UpdatedDate: '2026-01-02T10:00:00Z',
    AddedBy: 'ana',
    ModifiedBy: 'luis',
  };
  const merged = { ...base, ...overrides };
  return EXPECTED_HEADER.map((name) => merged[name]);
};

const analyze = (...rows: string[][]) => analyzeRows([HEADER, ...rows]);

describe('analyzeRows', () => {
  describe('header', () => {
    it('throws on an unexpected header', () => {
      const header: string[] = [...HEADER];
      header[2] = 'Upc';
      expect(() => analyzeRows([header, row()])).toThrow(/Encabezado/);
    });

    it('throws on an empty file', () => {
      expect(() => analyzeRows([])).toThrow(/vacío/);
    });
  });

  describe('rejections', () => {
    it.each([
      ['11 digits', '10433218194', /11 dígitos/],
      ['scientific notation', '4.24E+11', /notación científica/],
      ['a letter', '32871O122691', /no numéricos/],
      ['empty', '', /vacío/],
    ])('rejects a UPC with %s and never fixes it', (_, upc, reason) => {
      const result = analyze(row({ UpcCode: upc }));
      expect(result.valid).toHaveLength(0);
      expect(result.rejected).toEqual([
        expect.objectContaining({
          line: 2,
          reason: expect.stringMatching(reason),
        }),
      ]);
    });

    it('rejects a row with the wrong column count and still finds its UPC', () => {
      const broken = row();
      broken.splice(2, 0, ' Pack 2');
      const result = analyze(broken);
      expect(result.rejected[0]).toMatchObject({
        upcCode: '123456789012',
        reason: expect.stringMatching(/10 columnas/),
      });
    });

    it('rejects empty category or subcategory codes', () => {
      const result = analyze(
        row({ CategoryCode: '' }),
        row({ Id: '2', UpcCode: '123456789013', SubCategoryCode: ' ' }),
      );
      expect(result.rejected.map((r) => r.reason)).toEqual([
        'CategoryCode vacío',
        'SubCategoryCode vacío',
      ]);
    });

    it('rejects a subcategory used under a category other than its owner', () => {
      const result = analyze(
        row({
          Id: '1',
          UpcCode: '100000000001',
          CategoryCode: 'LAC',
          SubCategoryCode: 'LAC-LEC',
        }),
        row({
          Id: '2',
          UpcCode: '100000000002',
          CategoryCode: 'LAC',
          SubCategoryCode: 'LAC-LEC',
        }),
        row({
          Id: '3',
          UpcCode: '100000000003',
          CategoryCode: 'BEB',
          SubCategoryCode: 'LAC-LEC',
        }),
      );
      expect(result.valid).toHaveLength(2);
      expect(result.rejected).toEqual([
        expect.objectContaining({
          sourceId: '3',
          reason: expect.stringMatching(/pertenece a la categoría LAC/),
        }),
      ]);
    });
  });

  describe('normalization and warnings', () => {
    it('trims fields and upper-cases codes, with warnings', () => {
      const result = analyze(
        row({
          UpcCode: ' 123456789012 ',
          CategoryCode: 'beb',
          SubCategoryCode: 'beb-agu',
        }),
      );
      expect(result.valid[0]).toMatchObject({
        upcCode: '123456789012',
        categoryCode: 'BEB',
        subCategoryCode: 'BEB-AGU',
      });
      expect(result.warnings.map((w) => w.reason)).toEqual([
        expect.stringMatching(/espacios sobrantes en: UpcCode/),
        expect.stringMatching(/mayúsculas/),
      ]);
    });

    it.each([
      ['an impossible date', '2026-02-30T10:00:00Z', /no es una fecha real/],
      ['a non ISO date', '15/03/2026 10:00', /no tiene formato ISO/],
      ['milliseconds', '2026-01-01T10:00:00.000Z', /no tiene formato ISO/],
    ])('stores %s as null with a warning', (_, value, reason) => {
      const result = analyze(row({ DateAdded: value }));
      expect(result.valid[0].dateAdded).toBeNull();
      expect(result.warnings[0].reason).toMatch(reason);
    });

    it('loads UpdatedDate earlier than DateAdded as is, with a warning', () => {
      const result = analyze(
        row({
          DateAdded: '2026-06-20T10:00:00Z',
          UpdatedDate: '2026-01-05T09:00:00Z',
        }),
      );
      expect(result.valid[0].updatedDate).toEqual(
        new Date('2026-01-05T09:00:00Z'),
      );
      expect(result.warnings[0].reason).toMatch(/anterior a DateAdded/);
    });

    it('stores an empty description as null, with a warning', () => {
      const result = analyze(row({ UpcDescription: '' }));
      expect(result.valid[0].upcDescription).toBeNull();
      expect(result.warnings[0].reason).toMatch(/UpcDescription vacía/);
    });

    it('keeps the leading zero of a UPC', () => {
      expect(analyze(row({ UpcCode: '010433218194' })).valid[0].upcCode).toBe(
        '010433218194',
      );
    });
  });

  describe('duplicates', () => {
    it('skips an exact duplicate', () => {
      const result = analyze(row(), row());
      expect(result.valid).toHaveLength(1);
      expect(result.duplicates).toEqual([
        expect.objectContaining({
          line: 3,
          reason: expect.stringMatching(/línea 2/),
        }),
      ]);
    });

    it('treats rows identical after normalization as exact duplicates', () => {
      const result = analyze(row(), row({ CategoryCode: ' beb ' }));
      expect(result.duplicates).toHaveLength(1);
      expect(result.warnings).toHaveLength(0);
    });

    it('keeps the most recent UpdatedDate on a conflict, wherever it appears', () => {
      const result = analyze(
        row({ Id: '9', UpdatedDate: '2026-02-10T20:23:29Z' }),
        row({
          Id: '101',
          UpcDescription: 'Otro',
          UpdatedDate: '2026-04-02T18:45:00Z',
        }),
      );
      expect(result.valid.map((v) => v.sourceId)).toEqual([101]);
      expect(result.conflicts).toEqual([
        expect.objectContaining({
          sourceId: '9',
          reason: expect.stringMatching(/Id 101/),
        }),
      ]);
    });

    it('does not report warnings of rows that are not loaded', () => {
      const result = analyze(
        row(),
        row({ UpcDescription: '', UpdatedDate: '2025-01-01T00:00:00Z' }),
      );
      expect(result.conflicts).toHaveLength(1);
      expect(result.warnings).toHaveLength(0);
    });
  });

  describe('with the real productos.csv', () => {
    const records = parse(
      readFileSync(join(__dirname, '../../productos.csv')),
      {
        bom: true,
        skip_empty_lines: true,
        relax_column_count: true,
      },
    ) as string[][];
    const result = analyzeRows(records);
    const ids = (issues: { sourceId: string | null }[]) =>
      issues.map((i) => i.sourceId);

    it('accounts for every row', () => {
      expect(result.totalRows).toBe(120);
      expect(result.valid).toHaveLength(111);
      expect(
        result.valid.length +
          result.rejected.length +
          result.duplicates.length +
          result.conflicts.length,
      ).toBe(result.totalRows);
    });

    it('rejects the expected rows', () => {
      expect(ids(result.rejected)).toEqual([
        '103',
        '104',
        '105',
        '112',
        '113',
        '114',
        '118',
      ]);
    });

    it('finds the exact duplicate and the conflict', () => {
      expect(ids(result.duplicates)).toEqual(['2']);
      expect(ids(result.conflicts)).toEqual(['9']);
      expect(
        result.valid.find((v) => v.upcCode === '731135748917')?.sourceId,
      ).toBe(101);
    });

    it('warns on the expected rows', () => {
      expect(ids(result.warnings)).toEqual([
        '107',
        '108',
        '111',
        '115',
        '116',
        '117',
      ]);
    });

    it('builds 5 categories with 17 subcategories', () => {
      expect(Object.keys(result.categories)).toHaveLength(5);
      expect(Object.values(result.categories).flat()).toHaveLength(17);
    });
  });
});
