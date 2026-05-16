import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { TransferEventEntity } from './entities/transfer-event.entity';
import { PostgresTransferEventStore } from './store/postgres-transfer-event.store';
import { TRANSFER_EVENT_STORE } from './store/transfer-event.store';
import { TransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';

@Module({
  imports: [TypeOrmModule.forFeature([TransferEventEntity])],
  controllers: [TransfersController],
  providers: [
    TransfersService,
    {
      provide: TRANSFER_EVENT_STORE,
      useClass: PostgresTransferEventStore,
    },
  ],
  exports: [TRANSFER_EVENT_STORE],
})
export class TransfersModule {}
