import { HttpException, HttpStatus } from '@nestjs/common';
import type { Role } from '@prisma/client';
import { ErrorService } from '../common/errors/error.service';
import type { PrismaService } from '../prisma/prisma.service';
import { rejection } from '../test-utils/http-context';
import { ALL_PERMISSIONS, CATALOG_READ, PRODUCTS_READ } from './permissions';
import { RolesCommandService } from './roles-command.service';
import type { RolesQueryService } from './roles-query.service';

const ADMIN_MESSAGE =
  'El rol admin es del sistema y no se puede eliminar ni reducir';

const role = (code: string, permissions: string[]): Role => ({
  id: code === 'admin' ? 1 : 2,
  code,
  name: code,
  weight: 1,
  permissions,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
});

describe('RolesCommandService', () => {
  /** Only the PrismaService methods the command service calls. */
  let prisma: {
    role: { create: jest.Mock; update: jest.Mock };
    user: { count: jest.Mock };
  };
  let rolesQuery: { findById: jest.Mock; findByCode: jest.Mock };
  let service: RolesCommandService;

  beforeEach(() => {
    prisma = {
      role: {
        create: jest.fn(({ data }: { data: object }) =>
          Promise.resolve({ ...role('auditor', []), ...data }),
        ),
        update: jest.fn(({ data }: { data: object }) =>
          Promise.resolve({ ...role('admin', [...ALL_PERMISSIONS]), ...data }),
        ),
      },
      user: { count: jest.fn().mockResolvedValue(0) },
    };
    rolesQuery = {
      findById: jest.fn(),
      findByCode: jest.fn().mockResolvedValue(null),
    };
    service = new RolesCommandService(
      prisma as unknown as PrismaService,
      rolesQuery as unknown as RolesQueryService,
      new ErrorService(),
    );
  });

  const failure = async (promise: Promise<unknown>) =>
    (await rejection(promise)) as HttpException;

  it('does not delete the admin role', async () => {
    rolesQuery.findById.mockResolvedValue(role('admin', [...ALL_PERMISSIONS]));

    const error = await failure(service.remove(1));

    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(error.message).toBe(ADMIN_MESSAGE);
    expect(prisma.role.update).not.toHaveBeenCalled();
  });

  it('does not remove any permission from the admin role', async () => {
    rolesQuery.findById.mockResolvedValue(role('admin', [...ALL_PERMISSIONS]));

    const error = await failure(
      service.update(1, { permissions: ALL_PERMISSIONS.slice(1) }),
    );

    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(error.message).toBe(ADMIN_MESSAGE);
    expect(prisma.role.update).not.toHaveBeenCalled();
  });

  it('still lets the admin role be renamed', async () => {
    rolesQuery.findById.mockResolvedValue(role('admin', [...ALL_PERMISSIONS]));

    const result = await service.update(1, {
      name: 'Superusuario',
      permissions: [...ALL_PERMISSIONS],
    });

    expect(prisma.role.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: expect.objectContaining({ name: 'Superusuario' }) as unknown,
    });
    expect(result.name).toBe('Superusuario');
  });

  it('does not delete a role that has active users', async () => {
    rolesQuery.findById.mockResolvedValue(role('manager', [CATALOG_READ]));
    prisma.user.count.mockResolvedValue(3);

    const error = await failure(service.remove(2));

    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(error.message).toBe('El rol tiene usuarios asignados');
    expect(prisma.user.count).toHaveBeenCalledWith({
      where: { roleId: 2, deletedAt: null },
    });
  });

  it('soft-deletes a role without users by setting deletedAt', async () => {
    rolesQuery.findById.mockResolvedValue(role('manager', [CATALOG_READ]));

    await service.remove(2);

    expect(prisma.role.update).toHaveBeenCalledWith({
      where: { id: 2 },
      data: { deletedAt: expect.any(Date) as unknown },
    });
  });

  it('answers 409 when the code already exists, and dedupes permissions on create', async () => {
    rolesQuery.findByCode.mockResolvedValueOnce(role('auditor', []));
    const duplicate = await failure(
      service.create({
        code: 'auditor',
        name: 'A',
        weight: 3,
        permissions: [],
      }),
    );
    expect(duplicate.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(duplicate.message).toBe('El rol auditor ya existe');
    expect(prisma.role.create).not.toHaveBeenCalled();

    await service.create({
      code: 'auditor',
      name: 'A',
      weight: 3,
      permissions: [PRODUCTS_READ, CATALOG_READ, PRODUCTS_READ],
    });
    expect(prisma.role.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        permissions: [CATALOG_READ, PRODUCTS_READ],
      }) as unknown,
    });
  });
});
