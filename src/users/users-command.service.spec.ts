import { HttpException, HttpStatus } from '@nestjs/common';
import type { Role } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { ErrorService } from '../common/errors/error.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { RolesQueryService } from '../roles/roles-query.service';
import { rejection } from '../test-utils/http-context';
import { UsersCommandService } from './users-command.service';
import type { UsersQueryService } from './users-query.service';
import type { UserWithRole } from './users.mapper';

const roleRow = (id: number, code: string, name: string): Role => ({
  id,
  code,
  name,
  weight: id,
  permissions: [],
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
});
const adminRole = roleRow(1, 'admin', 'Administrador');
const managerRole = roleRow(2, 'manager', 'Gerente');

const userWith = (id: number, role: Role): UserWithRole => ({
  id,
  username: `u${id}@prueba.local`,
  roleId: role.id,
  role,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
});

const me = { id: 1, username: 'admin@prueba.local' } as AuthenticatedUser;
const LAST_ADMIN = 'Debe quedar al menos un administrador activo';

describe('UsersCommandService', () => {
  /** Only the PrismaService methods the command service calls. */
  let prisma: { user: { create: jest.Mock; update: jest.Mock } };
  let usersQuery: {
    findById: jest.Mock;
    findByUsername: jest.Mock;
    countActiveAdmins: jest.Mock;
  };
  let rolesQuery: { findByCode: jest.Mock };
  let service: UsersCommandService;

  beforeEach(() => {
    prisma = {
      user: {
        create: jest.fn().mockResolvedValue(userWith(9, managerRole)),
        update: jest.fn().mockResolvedValue(userWith(5, managerRole)),
      },
    };
    usersQuery = {
      findById: jest.fn(),
      findByUsername: jest.fn().mockResolvedValue(null),
      countActiveAdmins: jest.fn().mockResolvedValue(2),
    };
    rolesQuery = {
      findByCode: jest.fn((code: string) =>
        Promise.resolve(
          [adminRole, managerRole].find((r) => r.code === code) ?? null,
        ),
      ),
    };
    service = new UsersCommandService(
      prisma as unknown as PrismaService,
      usersQuery as unknown as UsersQueryService,
      rolesQuery as unknown as RolesQueryService,
      new ErrorService(),
    );
  });

  const failure = async (promise: Promise<unknown>) =>
    (await rejection(promise)) as HttpException;

  it('does not let you delete yourself', async () => {
    usersQuery.findById.mockResolvedValue(userWith(1, adminRole));

    const error = await failure(service.remove(1, me));

    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(error.message).toBe('No puedes eliminar tu propio usuario');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('does not delete the last active admin', async () => {
    usersQuery.findById.mockResolvedValue(userWith(5, adminRole));
    usersQuery.countActiveAdmins.mockResolvedValue(1);

    const error = await failure(service.remove(5, me));

    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(error.message).toBe(LAST_ADMIN);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('does not demote the last active admin', async () => {
    usersQuery.findById.mockResolvedValue(userWith(1, adminRole));
    usersQuery.countActiveAdmins.mockResolvedValue(1);

    const error = await failure(service.update(1, { roleCode: 'manager' }));

    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(error.message).toBe(LAST_ADMIN);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('deletes an admin when another active admin remains (soft delete)', async () => {
    usersQuery.findById.mockResolvedValue(userWith(5, adminRole));
    usersQuery.countActiveAdmins.mockResolvedValue(2);

    await service.remove(5, me);

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { deletedAt: expect.any(Date) as unknown },
    });
  });

  it('answers 409 for a duplicate username and 400 for an unknown role', async () => {
    usersQuery.findByUsername.mockResolvedValueOnce(userWith(3, managerRole));
    const duplicate = await failure(
      service.create({
        username: 'u3@prueba.local',
        password: 'Clave123',
        roleCode: 'manager',
      }),
    );
    expect(duplicate.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(duplicate.message).toBe('El usuario u3@prueba.local ya existe');

    const unknownRole = await failure(
      service.create({
        username: 'x@prueba.local',
        password: 'Clave123',
        roleCode: 'nope',
      }),
    );
    expect(unknownRole.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(unknownRole.message).toBe('El rol nope no existe');
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('stores a trimmed lower-case username and a bcrypt hash, never the plain password', async () => {
    await service.create({
      username: '  X@Prueba.Local ',
      password: 'Clave123',
      roleCode: 'manager',
    });

    const { data } = prisma.user.create.mock.calls[0][0] as {
      data: { username: string; passwordHash: string };
    };
    expect(data.username).toBe('x@prueba.local');
    expect(data.passwordHash).toMatch(/^\$2[ab]\$10\$/);
    expect(JSON.stringify(data)).not.toContain('Clave123');
  });

  it('returns a response without the password hash', async () => {
    const result = await service.create({
      username: 'x@prueba.local',
      password: 'Clave123',
      roleCode: 'manager',
    });

    expect(result).not.toHaveProperty('passwordHash');
    expect(result.role).toEqual({ id: 2, code: 'manager', name: 'Gerente' });
  });
});
