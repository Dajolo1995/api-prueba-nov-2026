import { Injectable } from '@nestjs/common';
import type { Prisma, Role } from '@prisma/client';
import { ErrorService } from '../common/errors/error.service';
import {
  Paginated,
  pageWindow,
  toPaginated,
} from '../common/pagination/paginated';
import { escapeLike } from '../common/utils/text';
import { PrismaService } from '../prisma/prisma.service';
import { ListRolesQueryDto } from './dto/list-roles-query.dto';
import { ALL_PERMISSIONS, Permission } from './permissions';
import { RoleResponse, toRoleResponse } from './roles.mapper';

/** Read side of roles. Every read filters out soft-deleted rows (deletedAt: null). */
@Injectable()
export class RolesQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly errors: ErrorService,
  ) {}

  async findAll(query: ListRolesQueryDto): Promise<Paginated<RoleResponse>> {
    try {
      const where: Prisma.RoleWhereInput = {
        deletedAt: null,
        ...(query.search && {
          OR: [
            {
              code: { contains: escapeLike(query.search), mode: 'insensitive' },
            },
            {
              name: { contains: escapeLike(query.search), mode: 'insensitive' },
            },
          ],
        }),
      };
      const [data, total] = await this.prisma.$transaction([
        this.prisma.role.findMany({
          where,
          orderBy: [{ weight: 'asc' }, { code: 'asc' }],
          ...pageWindow(query),
        }),
        this.prisma.role.count({ where }),
      ]);
      return toPaginated([data, total], query, toRoleResponse);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Every permission the API knows, for the front end's role form. */
  listPermissions(): readonly Permission[] {
    try {
      return ALL_PERMISSIONS;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Active role or 404. */
  async findById(id: number): Promise<Role> {
    try {
      const role = await this.prisma.role.findFirst({
        where: { id, deletedAt: null },
      });
      if (!role) this.errors.notFound(`El rol con id ${id} no existe`);
      return role;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Active role by code, or null. */
  async findByCode(code: string): Promise<Role | null> {
    try {
      return await this.prisma.role.findFirst({
        where: { code, deletedAt: null },
      });
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
