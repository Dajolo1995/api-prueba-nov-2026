import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ProductInputDto } from './product-input.dto';

const valid = {
  upcCode: '010433218194',
  categoryCode: 'BEB',
  subCategoryCode: 'BEB-AGU',
};

/** Same pipeline as the global ValidationPipe: transform, then validate. */
const errorsFor = async (body: object) => {
  const dto = plainToInstance(ProductInputDto, body);
  const errors = await validate(dto, {
    whitelist: true,
    stopAtFirstError: true,
  });
  return {
    dto,
    byField: Object.fromEntries(
      errors.map((error) => [
        error.property,
        Object.values(error.constraints ?? {}),
      ]),
    ),
  };
};

describe('ProductInputDto', () => {
  it('accepts a valid product and keeps the leading zero', async () => {
    const { dto, byField } = await errorsFor(valid);
    expect(byField).toEqual({});
    expect(dto.upcCode).toBe('010433218194');
  });

  it.each(['upcCode', 'categoryCode', 'subCategoryCode'])(
    'reports a missing %s',
    async (field) => {
      const body: Record<string, string> = { ...valid };
      delete body[field];
      const { byField } = await errorsFor(body);
      expect(byField[field]?.[0]).toMatch(/obligatorio/);
    },
  );

  it.each([
    ['11 digits', '10433218194'],
    ['a letter', '32871O122691'],
    ['scientific notation', '4.24E+11'],
  ])('rejects a UPC with %s', async (_, upcCode) => {
    const { byField } = await errorsFor({ ...valid, upcCode });
    expect(byField.upcCode).toEqual([
      'upcCode es obligatorio y debe tener exactamente 12 dígitos',
    ]);
  });

  it('rejects a numeric UPC (JSON number), which would lose leading zeros', async () => {
    const { byField } = await errorsFor({ ...valid, upcCode: 104332181940 });
    expect(byField.upcCode).toBeDefined();
  });

  it('normalizes codes and description, and strips audit fields', async () => {
    const { dto, byField } = await errorsFor({
      ...valid,
      categoryCode: ' beb ',
      subCategoryCode: 'beb-agu',
      upcDescription: '   ',
      addedBy: 'hacker',
      dateAdded: '2000-01-01T00:00:00Z',
    });
    expect(byField).toEqual({});
    expect(dto).toMatchObject({
      categoryCode: 'BEB',
      subCategoryCode: 'BEB-AGU',
    });
    expect(dto.upcDescription).toBeNull();
  });
});
