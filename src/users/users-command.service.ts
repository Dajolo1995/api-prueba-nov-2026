import { Injectable } from '@nestjs/common';
import type { Prisma, Role } from '@prisma/client';
import { hash } from 'bcryptjs';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { ErrorService } from '../common/errors/error.service';
import { PrismaService } from '../prisma/prisma.service';
import { ADMIN_ROLE_CODE } from '../roles/permissions';
import { RolesQueryService } from '../roles/roles-query.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { BCRYPT_ROUNDS } from './password';
import { UsersQueryService } from './users-query.service';
import { toUserResponse, UserResponse } from './users.mapper';

const LAST_ADMIN = 'Debe quedar al menos un administrador activo';

/** Usernames are stored trimmed and lower-case (the DTO already does it; this keeps the rule here too). */
const normalizeUsername = (username: string): string =>
  username.trim().toLowerCase();

/** Write side of users. Reads go through UsersQueryService. */
@Injectable()
export class UsersCommandService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersQuery: UsersQueryService,
    private readonly rolesQuery: RolesQueryService,
    private readonly errors: ErrorService,
  ) {}

  async create(dto: CreateUserDto): Promise<UserResponse> {
    try {
      const username = normalizeUsername(dto.username);
      await this.assertUsernameFree(username);
      const role = await this.resolveRole(dto.roleCode);
      const user = await this.prisma.user.create({
        data: {
          username,
          passwordHash: await hash(dto.password, BCRYPT_ROUNDS),
          roleId: role.id,
        },
        include: { role: true },
      });
      return toUserResponse(user);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  async update(id: number, dto: UpdateUserDto): Promise<UserResponse> {
    try {
      const user = await this.usersQuery.findById(id);
      const data: Prisma.UserUncheckedUpdateInput = {};

      if (dto.username !== undefined) {
        const username = normalizeUsername(dto.username);
        if (username !== user.username) {
          await this.assertUsernameFree(username, id);
          data.username = username;
        }
      }
      if (dto.password !== undefined) {
        data.passwordHash = await hash(dto.password, BCRYPT_ROUNDS);
      }
      if (dto.roleCode !== undefined && dto.roleCode !== user.role.code) {
        const role = await this.resolveRole(dto.roleCode);
        if (user.role.code === ADMIN_ROLE_CODE) await this.assertNotLastAdmin();
        data.roleId = role.id;
      }

      if (Object.keys(data).length === 0) return toUserResponse(user);
      const updated = await this.prisma.user.update({
        where: { id },
        data,
        include: { role: true },
      });
      return toUserResponse(updated);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Soft delete. You cannot delete yourself or the last active admin. */
  async remove(id: number, currentUser: AuthenticatedUser): Promise<void> {
    try {
      const user = await this.usersQuery.findById(id);
      if (user.id === currentUser.id) {
        this.errors.conflict('No puedes eliminar tu propio usuario');
      }
      if (user.role.code === ADMIN_ROLE_CODE) await this.assertNotLastAdmin();
      await this.prisma.user.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private async assertUsernameFree(
    username: string,
    exceptId?: number,
  ): Promise<void> {
    try {
      const existing = await this.usersQuery.findByUsername(username);
      if (existing && existing.id !== exceptId) {
        this.errors.conflict(`El usuario ${username} ya existe`);
      }
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private async resolveRole(code: string): Promise<Role> {
    try {
      const role = await this.rolesQuery.findByCode(code);
      if (!role) this.errors.badRequest(`El rol ${code} no existe`);
      return role;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Called before an admin is deleted or demoted. */
  private async assertNotLastAdmin(): Promise<void> {
    try {
      if ((await this.usersQuery.countActiveAdmins()) <= 1) {
        this.errors.conflict(LAST_ADMIN);
      }
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
