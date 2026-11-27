import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { CommonModule } from './../src/common/common.module';
import { PruebaModule } from './../src/prueba/prueba.module';

// Solo se cargan PruebaModule y CommonModule (global, provee ErrorService)
// para que la prueba no dependa de la base de datos.
describe('PruebaController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [CommonModule, PruebaModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/api/prueba (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/prueba')
      .expect(200)
      .expect('Hello world');
  });

  afterEach(async () => {
    await app.close();
  });
});
