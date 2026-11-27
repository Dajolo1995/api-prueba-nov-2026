import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogModule } from './catalog/catalog.module';
import { CommonModule } from './common/common.module';
import { validateEnv } from './config/env.validation';
import { typeOrmConfigFactory } from './config/typeorm.config';
import { ProductsModule } from './products/products.module';
import { PruebaModule } from './prueba/prueba.module';
import { RolesModule } from './roles/roles.module';
import { SeedModule } from './seed/seed.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: typeOrmConfigFactory,
    }),
    CommonModule,
    CatalogModule,
    ProductsModule,
    RolesModule,
    UsersModule,
    SeedModule,
    PruebaModule,
  ],
})
export class AppModule {}
