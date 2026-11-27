import 'dotenv/config';
import { DataSource } from 'typeorm';
import { ENTITIES } from './entities';

/**
 * DataSource for the TypeORM CLI (yarn db:migrate / db:revert).
 * The app itself uses typeOrmConfigFactory; both point at the same
 * migrations folder and keep synchronize off.
 */
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: ENTITIES,
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false,
});
