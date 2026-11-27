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
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/require-permissions.decorator';
import { Paginated } from '../common/pagination/paginated';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import {
  USERS_CREATE,
  USERS_DELETE,
  USERS_READ,
  USERS_UPDATE,
} from '../roles/permissions';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersCommandService } from './users-command.service';
import { UsersQueryService } from './users-query.service';
import { toUserResponse, UserResponse } from './users.mapper';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersQuery: UsersQueryService,
    private readonly usersCommand: UsersCommandService,
  ) {}

  @Get()
  @RequirePermissions(USERS_READ)
  findAll(@Query() query: ListUsersQueryDto): Promise<Paginated<UserResponse>> {
    return this.usersQuery.findAll(query);
  }

  @Get(':id')
  @RequirePermissions(USERS_READ)
  async findById(@Param('id', ParseIdPipe) id: number): Promise<UserResponse> {
    return toUserResponse(await this.usersQuery.findById(id));
  }

  @Post()
  @RequirePermissions(USERS_CREATE)
  create(@Body() dto: CreateUserDto): Promise<UserResponse> {
    return this.usersCommand.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(USERS_UPDATE)
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: UpdateUserDto,
  ): Promise<UserResponse> {
    return this.usersCommand.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(USERS_DELETE)
  remove(
    @Param('id', ParseIdPipe) id: number,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<void> {
    return this.usersCommand.remove(id, currentUser);
  }
}
