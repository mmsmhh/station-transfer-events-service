import { writeFileSync } from 'fs';
import { resolve } from 'path';

import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { HealthCheckService, TypeOrmHealthIndicator } from '@nestjs/terminus';

import { HealthController } from '../health/controllers/health.controller';
import { buildSwaggerConfig } from '../openapi.config';
import { StationsController } from '../transfers/controllers/stations.controller';
import { TransfersController } from '../transfers/controllers/transfers.controller';
import { StationsService } from '../transfers/services/stations.service';
import { TransfersService } from '../transfers/services/transfers.service';
import { TRANSFER_EVENT_STORE } from '../transfers/store/transfer-event.store';

@Module({
  controllers: [TransfersController, StationsController, HealthController],
  providers: [
    TransfersService,
    StationsService,
    { provide: TRANSFER_EVENT_STORE, useValue: null },
    { provide: HealthCheckService, useValue: null },
    { provide: TypeOrmHealthIndicator, useValue: null },
  ],
})
class DocsModule {}

async function main(): Promise<void> {
  const app = await NestFactory.create(DocsModule, { logger: false });

  const document = SwaggerModule.createDocument(app, buildSwaggerConfig());

  const outPath = resolve(__dirname, '../../openapi.json');

  writeFileSync(outPath, JSON.stringify(document, null, 2) + '\n');

  console.log(`openapi.json written to ${outPath}`);

  await app.close();
}

void main();
