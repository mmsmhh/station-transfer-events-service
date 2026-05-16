import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { StationsController } from './controllers/stations.controller';
import { TransfersController } from './controllers/transfers.controller';
import { TransferEventEntity } from './entities/transfer-event.entity';
import { StationsService } from './services/stations.service';
import { TransfersService } from './services/transfers.service';
import { PostgresTransferEventStore } from './store/postgres-transfer-event.store';
import { TRANSFER_EVENT_STORE } from './store/transfer-event.store';

@Module({
  imports: [TypeOrmModule.forFeature([TransferEventEntity])],
  controllers: [TransfersController, StationsController],
  providers: [
    TransfersService,
    StationsService,
    {
      provide: TRANSFER_EVENT_STORE,
      useClass: PostgresTransferEventStore,
    },
  ],
  exports: [TRANSFER_EVENT_STORE],
})
export class TransfersModule {}
