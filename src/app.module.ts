import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { validateEnv } from './config/env.validation';
import { dataSourceOptions } from './config/typeorm.config';
import { HealthModule } from './health/health.module';
import { TransfersModule } from './transfers/transfers.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    TypeOrmModule.forRoot(dataSourceOptions),
    TransfersModule,
    HealthModule,
  ],
})
export class AppModule {}
