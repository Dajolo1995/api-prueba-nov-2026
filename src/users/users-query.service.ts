import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ErrorService } from '../common/errors/error.service';
import {
  Paginated,
  pageWindow,
  toPaginated,
} from '../common/pagination/paginated';
import { escapeLike } from '../common/utils/text';
import { PrismaService } from '../prisma/prisma.service';
import { ADMIN_ROLE_CODE } from '../roles/permissions';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { toUserResponse, UserResponse, UserWithRole } from './users.mapper';

/**
 * Read side of users. Every read filters out soft-deleted rows
 * (deletedAt: null). The password hash is omitted globally by PrismaService;
 * only findByUsernameWithPassword asks for it.
 */
@Injectable()
export class UsersQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly errors: ErrorService,
  ) {}

  /** Users ordered by id, with their role. */
  async findAll(query: ListUsersQueryDto): Promise<Paginated<UserResponse>> {
    try {
      const where: Prisma.UserWhereInput = {
        deletedAt: null,
        ...(query.search && {
          username: { contains: escapeLike(query.search), mode: 'insensitive' },
        }),
        ...(query.roleCode && { role: { code: query.roleCode } }),
      };
      const [data, total] = await this.prisma.$transaction([
        this.prisma.user.findMany({
          where,
          include: { role: true },
          orderBy: { id: 'asc' },
          ...pageWindow(query),
        }),
        this.prisma.user.count({ where }),
      ]);
      return toPaginated([data, total], query, toUserResponse);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Active user with its role, or 404 when it does not exist. */
  async findById(id: number): Promise<UserWithRole> {
    try {
      const user = await this.findActiveById(id);
      if (!user) this.errors.notFound(`El usuario con id ${id} no existe`);
      return user;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /**
   * Active user with its role, or null. The role is returned even if it was
   * soft-deleted; callers that care (JwtAuthGuard) check role.deletedAt.
   */
  async findActiveById(id: number): Promise<UserWithRole | null> {
    try {
      return await this.prisma.user.findFirst({
        where: { id, deletedAt: null },
        include: { role: true },
      });
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Active user with the same username, case-insensitively, or null. */
  async findByUsername(username: string): Promise<UserWithRole | null> {
    try {
      return await this.prisma.user.findFirst({
        where: {
          username: { equals: username.trim(), mode: 'insensitive' },
          deletedAt: null,
        },
        include: { role: true },
      });
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /**
   * For login only: the one query that loads passwordHash. Matches the
   * username case-insensitively after trimming it; soft-deleted users and
   * users whose role was soft-deleted are not found.
   */
  async findByUsernameWithPassword(
    username: string,
  ): Promise<(UserWithRole & { passwordHash: string }) | null> {
    try {
      return await this.prisma.user.findFirst({
        where: {
          username: { equals: username.trim(), mode: 'insensitive' },
          deletedAt: null,
          role: { deletedAt: null },
        },
        omit: { passwordHash: false },
        include: { role: true },
      });
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Active users whose (active) role is admin. */
  async countActiveAdmins(): Promise<number> {
    try {
      return await this.prisma.user.count({
        where: {
          deletedAt: null,
          role: { code: ADMIN_ROLE_CODE, deletedAt: null },
        },
      });
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
