import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { TransferEventEntity } from './entities/transfer-event.entity';
import { StationsController } from './stations.controller';
import { StationsService } from './stations.service';
import { PostgresTransferEventStore } from './store/postgres-transfer-event.store';
import { TRANSFER_EVENT_STORE } from './store/transfer-event.store';
import { TransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';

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
