import { Module } from '@nestjs/common';
import { RolesCommandService } from './roles-command.service';
import { RolesController } from './roles.controller';
import { RolesQueryService } from './roles-query.service';

@Module({
  controllers: [RolesController],
  providers: [RolesQueryService, RolesCommandService],
  exports: [RolesQueryService],
})
export class RolesModule {}
