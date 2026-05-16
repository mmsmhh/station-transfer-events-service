import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createTestApp, truncateTransferEvents } from './setup-app';

describe('POST /transfers — validation (fail-fast)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncateTransferEvents(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const validEvent = {
    event_id: 'evt_valid',
    station_id: 'S1',
    amount: 100,
    status: 'approved',
    created_at: '2026-05-16T10:00:00Z',
  };

  it('rejects a batch with a missing event_id, negative amount, and malformed created_at all at once', async () => {
    const response = await request(app.getHttpServer())
      .post('/transfers')
      .send({
        events: [
          {
            station_id: 'S1',
            amount: -5,
            status: 'approved',
            created_at: 'not-a-date',
          },
        ],
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
    expect(response.body.error).toBe('Bad Request');
    expect(response.body.path).toBe('/transfers');
    expect(typeof response.body.timestamp).toBe('string');

    const messages: string[] = response.body.message;
    expect(messages.some((m) => m.includes('event_id'))).toBe(true);
    expect(messages.some((m) => m.includes('amount'))).toBe(true);
    expect(messages.some((m) => m.includes('created_at'))).toBe(true);
  });

  it('rejects an empty events array with 400', async () => {
    const response = await request(app.getHttpServer()).post('/transfers').send({ events: [] });

    expect(response.status).toBe(400);
    expect(
      (response.body.message as string[]).some((m) => m.includes('events should not be empty')),
    ).toBe(true);
  });

  it('rejects unknown extra fields (whitelist) with 400', async () => {
    const response = await request(app.getHttpServer())
      .post('/transfers')
      .send({
        events: [{ ...validEvent, surprise_field: 'hello' }],
      });

    expect(response.status).toBe(400);
    expect(
      (response.body.message as string[]).some((m) =>
        m.includes('surprise_field should not exist'),
      ),
    ).toBe(true);
  });
});
