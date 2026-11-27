import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermissions } from '../auth/decorators/require-permissions.decorator';
import { Paginated } from '../common/pagination/paginated';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { CreateRoleDto } from './dto/create-role.dto';
import { ListRolesQueryDto } from './dto/list-roles-query.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import {
  Permission,
  ROLES_CREATE,
  ROLES_DELETE,
  ROLES_READ,
  ROLES_UPDATE,
} from './permissions';
import { RolesCommandService } from './roles-command.service';
import { RolesQueryService } from './roles-query.service';
import { RoleResponse, toRoleResponse } from './roles.mapper';

@Controller('roles')
export class RolesController {
  constructor(
    private readonly rolesQuery: RolesQueryService,
    private readonly rolesCommand: RolesCommandService,
  ) {}

  @Get()
  @RequirePermissions(ROLES_READ)
  findAll(@Query() query: ListRolesQueryDto): Promise<Paginated<RoleResponse>> {
    return this.rolesQuery.findAll(query);
  }

  /** Declared before :id so "permissions" is not parsed as an id. */
  @Get('permissions')
  @RequirePermissions(ROLES_READ)
  listPermissions(): readonly Permission[] {
    return this.rolesQuery.listPermissions();
  }

  @Get(':id')
  @RequirePermissions(ROLES_READ)
  async findById(@Param('id', ParseIdPipe) id: number): Promise<RoleResponse> {
    return toRoleResponse(await this.rolesQuery.findById(id));
  }

  @Post()
  @RequirePermissions(ROLES_CREATE)
  create(@Body() dto: CreateRoleDto): Promise<RoleResponse> {
    return this.rolesCommand.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(ROLES_UPDATE)
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: UpdateRoleDto,
  ): Promise<RoleResponse> {
    return this.rolesCommand.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(ROLES_DELETE)
  remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    return this.rolesCommand.remove(id);
  }
}
