import { Module } from '@nestjs/common';
import { RolesModule } from '../roles/roles.module';
import { UsersCommandService } from './users-command.service';
import { UsersController } from './users.controller';
import { UsersQueryService } from './users-query.service';

@Module({
  imports: [RolesModule],
  controllers: [UsersController],
  providers: [UsersQueryService, UsersCommandService],
  exports: [UsersQueryService],
})
export class UsersModule {}
