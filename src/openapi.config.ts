import { DocumentBuilder } from '@nestjs/swagger';

export function buildSwaggerConfig() {
  return new DocumentBuilder()
    .setTitle('Station Transfer Events Service')
    .setDescription(
      'Ingest station transfer events with idempotency and concurrency safety; expose reconciliation summaries per station.',
    )
    .setVersion('0.1.0')
    .addTag('transfers')
    .addTag('stations')
    .build();
}
