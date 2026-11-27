import { HttpException, HttpStatus, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import type { CatalogQueryService } from '../catalog/catalog-query.service';
import { ErrorService } from '../common/errors/error.service';
import { rejection } from '../test-utils/http-context';
import type { ProductInputDto } from './dto/product-input.dto';
import type { PrismaService } from '../prisma/prisma.service';
import { ProductsCommandService } from './products-command.service';
import type { ProductsQueryService } from './products-query.service';

const admin = { id: 1, username: 'admin@prueba.local' } as AuthenticatedUser;
const input = {
  upcCode: '123456789012',
  categoryCode: 'BEB',
  subCategoryCode: 'BEB-AGU',
  upcDescription: 'Agua 1L',
} satisfies ProductInputDto;
const BEB = { id: 10, code: 'BEB' };
const LAC = { id: 20, code: 'LAC' };
const BEB_AGU = { id: 100, code: 'BEB-AGU', categoryId: BEB.id };
const LAC_LEC = { id: 200, code: 'LAC-LEC', categoryId: LAC.id };

const savedProduct = {
  id: 5,
  upcCode: input.upcCode,
  upcDescription: input.upcDescription,
  subCategory: { code: 'BEB-AGU', category: { code: 'BEB' } },
  dateAdded: new Date('2026-01-01T00:00:00Z'),
  updatedDate: new Date('2026-01-01T00:00:00Z'),
  addedBy: admin.username,
  modifiedBy: admin.username,
};

describe('ProductsCommandService', () => {
  /** Only the PrismaService methods the command service calls. */
  let prisma: { product: { create: jest.Mock; update: jest.Mock } };
  let productsQuery: { findById: jest.Mock; findActiveByUpc: jest.Mock };
  let catalogQuery: {
    findCategoryByCode: jest.Mock;
    findSubCategoryByCode: jest.Mock;
  };
  let service: ProductsCommandService;

  beforeEach(() => {
    prisma = {
      product: {
        create: jest.fn().mockResolvedValue(savedProduct),
        update: jest.fn().mockResolvedValue(savedProduct),
      },
    };
    productsQuery = {
      findById: jest.fn().mockResolvedValue(savedProduct),
      findActiveByUpc: jest.fn().mockResolvedValue(null),
    };
    catalogQuery = {
      findCategoryByCode: jest.fn((code: string) =>
        Promise.resolve([BEB, LAC].find((c) => c.code === code) ?? null),
      ),
      findSubCategoryByCode: jest.fn((code: string) =>
        Promise.resolve(
          [BEB_AGU, LAC_LEC].find((s) => s.code === code) ?? null,
        ),
      ),
    };
    service = new ProductsCommandService(
      prisma as unknown as PrismaService,
      productsQuery as unknown as ProductsQueryService,
      catalogQuery as unknown as CatalogQueryService,
      new ErrorService(),
    );
  });

  const failure = async (promise: Promise<unknown>) =>
    (await rejection(promise)) as HttpException;

  it('answers 409 when the UPC belongs to another active product', async () => {
    productsQuery.findActiveByUpc.mockResolvedValue({ id: 99 });

    const error = await failure(service.create(input, admin));

    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(error.message).toBe('El UpcCode 123456789012 ya existe');
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('allows keeping its own UPC on update', async () => {
    productsQuery.findActiveByUpc.mockResolvedValue({ id: 5 });
    await expect(service.update(5, input, admin)).resolves.toMatchObject({
      id: 5,
    });
  });

  it('answers 400 when the subcategory belongs to another category', async () => {
    const error = await failure(
      service.create({ ...input, subCategoryCode: 'LAC-LEC' }, admin),
    );

    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(error.message).toBe(
      'La SubCategoría LAC-LEC no pertenece a la Categoría BEB',
    );
  });

  it.each([
    [{ categoryCode: 'XXX' }, 'La Categoría XXX no existe'],
    [{ subCategoryCode: 'BEB-XXX' }, 'La SubCategoría BEB-XXX no existe'],
  ])('answers 400 for an unknown code %p', async (override, message) => {
    const error = await failure(
      service.create({ ...input, ...override }, admin),
    );
    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(error.message).toBe(message);
  });

  it('takes the audit fields from the authenticated user and the clock, not from the client', async () => {
    const body = {
      ...input,
      addedBy: 'hacker',
      dateAdded: new Date('2000-01-01T00:00:00Z'),
    } as unknown as ProductInputDto;
    const before = Date.now() - 1000;

    await service.create(body, admin);

    const { data: created } = prisma.product.create.mock.calls[0][0] as {
      data: Record<string, unknown> & { dateAdded: Date; updatedDate: Date };
    };
    expect(created.addedBy).toBe('admin@prueba.local');
    expect(created.modifiedBy).toBe('admin@prueba.local');
    expect(created.dateAdded.getTime()).toBeGreaterThanOrEqual(before);
    expect(created.updatedDate).toEqual(created.dateAdded);
  });

  it('on update sets updatedDate and modifiedBy only', async () => {
    const editor = {
      id: 2,
      username: 'editor@prueba.local',
    } as AuthenticatedUser;

    await service.update(5, input, editor);

    const { where, data: changes } = prisma.product.update.mock.calls[0][0] as {
      where: { id: number };
      data: Record<string, unknown>;
    };
    expect(where).toEqual({ id: 5 });
    expect(changes.modifiedBy).toBe('editor@prueba.local');
    expect(changes.updatedDate).toBeInstanceOf(Date);
    expect(changes).not.toHaveProperty('addedBy');
    expect(changes).not.toHaveProperty('dateAdded');
  });

  it('answers 404 when updating or deleting a missing product', async () => {
    productsQuery.findById.mockRejectedValue(
      new NotFoundException('El producto con id 9 no existe'),
    );

    expect((await failure(service.update(9, input, admin))).getStatus()).toBe(
      404,
    );
    expect((await failure(service.remove(9))).getStatus()).toBe(404);
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  it('soft-deletes by setting deletedAt', async () => {
    await service.remove(5);
    expect(prisma.product.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { deletedAt: expect.any(Date) },
    });
  });
});
