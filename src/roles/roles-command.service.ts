import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ErrorService } from '../common/errors/error.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { ADMIN_ROLE_CODE, ALL_PERMISSIONS, Permission } from './permissions';
import { RolesQueryService } from './roles-query.service';
import { RoleResponse, toRoleResponse } from './roles.mapper';

const ADMIN_PROTECTED =
  'El rol admin es del sistema y no se puede eliminar ni reducir';

/** Removes repeats and keeps the canonical order of ALL_PERMISSIONS. */
const normalizePermissions = (permissions: Permission[]): Permission[] =>
  ALL_PERMISSIONS.filter((permission) => permissions.includes(permission));

/** Write side of roles. Reads go through RolesQueryService. */
@Injectable()
export class RolesCommandService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rolesQuery: RolesQueryService,
    private readonly errors: ErrorService,
  ) {}

  async create(dto: CreateRoleDto): Promise<RoleResponse> {
    try {
      if (await this.rolesQuery.findByCode(dto.code)) {
        this.errors.conflict(`El rol ${dto.code} ya existe`);
      }
      const role = await this.prisma.role.create({
        data: {
          code: dto.code,
          name: dto.name,
          weight: dto.weight,
          permissions: normalizePermissions(dto.permissions),
        },
      });
      return toRoleResponse(role);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  async update(id: number, dto: UpdateRoleDto): Promise<RoleResponse> {
    try {
      const role = await this.rolesQuery.findById(id);
      const data: Prisma.RoleUpdateInput = {};
      if (dto.permissions !== undefined) {
        const permissions = normalizePermissions(dto.permissions);
        const losesPermission =
          role.code === ADMIN_ROLE_CODE &&
          role.permissions.some((p) => !(permissions as string[]).includes(p));
        if (losesPermission) this.errors.conflict(ADMIN_PROTECTED);
        data.permissions = permissions;
      }
      if (dto.name !== undefined) data.name = dto.name;
      if (dto.weight !== undefined) data.weight = dto.weight;

      const updated = await this.prisma.role.update({ where: { id }, data });
      return toRoleResponse(updated);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Soft delete. The admin role and roles with active users are protected. */
  async remove(id: number): Promise<void> {
    try {
      const role = await this.rolesQuery.findById(id);
      if (role.code === ADMIN_ROLE_CODE) this.errors.conflict(ADMIN_PROTECTED);
      const activeUsers = await this.prisma.user.count({
        where: { roleId: id, deletedAt: null },
      });
      if (activeUsers > 0)
        this.errors.conflict('El rol tiene usuarios asignados');
      await this.prisma.role.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
