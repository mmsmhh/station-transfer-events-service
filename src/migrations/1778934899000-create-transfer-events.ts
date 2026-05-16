import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTransferEvents1778934899000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE transfer_events (
        event_id    TEXT          PRIMARY KEY,
        station_id  TEXT          NOT NULL,
        amount      NUMERIC(18,4) NOT NULL CHECK (amount >= 0),
        status      TEXT          NOT NULL,
        created_at  TIMESTAMPTZ   NOT NULL,
        ingested_at TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      );
    `);

    await queryRunner.query(`
      CREATE INDEX idx_transfer_events_station_id ON transfer_events (station_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_transfer_events_station_id;`);
    await queryRunner.query(`DROP TABLE IF EXISTS transfer_events;`);
  }
}
