import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';

import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication({ logger: false });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  await app.init();
  await app.listen(0);

  const dataSource = app.get(DataSource);
  await dataSource.runMigrations();

  return app;
}

export async function truncateTransferEvents(app: INestApplication): Promise<void> {
  const dataSource = app.get(DataSource);
  await dataSource.query('TRUNCATE TABLE transfer_events RESTART IDENTITY CASCADE');
}

export async function countTransferEvents(app: INestApplication): Promise<number> {
  const dataSource = app.get(DataSource);
  const rows = await dataSource.query('SELECT COUNT(*)::text AS count FROM transfer_events');
  return Number(rows[0]?.count ?? 0);
}
