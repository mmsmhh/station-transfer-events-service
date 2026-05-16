import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { countTransferEvents, createTestApp, truncateTransferEvents } from './setup-app';

describe('POST /transfers — ingest', () => {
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

  it('inserts a batch of 10 unique events and returns {inserted: 10, duplicates: 0}', async () => {
    const events = Array.from({ length: 10 }, (_, index) => ({
      event_id: `evt_${index}`,
      station_id: 'S1',
      amount: 100 + index,
      status: 'approved',
      created_at: '2026-05-16T10:00:00Z',
    }));

    const response = await request(app.getHttpServer()).post('/transfers').send({ events });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ inserted: 10, duplicates: 0 });
    expect(await countTransferEvents(app)).toBe(10);
  });

  it('reposting the same batch returns {inserted: 0, duplicates: 10} and stores no new rows', async () => {
    const events = Array.from({ length: 10 }, (_, index) => ({
      event_id: `evt_${index}`,
      station_id: 'S1',
      amount: 100 + index,
      status: 'approved',
      created_at: '2026-05-16T10:00:00Z',
    }));

    const firstResponse = await request(app.getHttpServer()).post('/transfers').send({ events });
    expect(firstResponse.body).toEqual({ inserted: 10, duplicates: 0 });

    const secondResponse = await request(app.getHttpServer()).post('/transfers').send({ events });
    expect(secondResponse.status).toBe(200);
    expect(secondResponse.body).toEqual({ inserted: 0, duplicates: 10 });
    expect(await countTransferEvents(app)).toBe(10);
  });

  it('counts intra-batch duplicates as duplicates and keeps the first occurrence', async () => {
    const events = [
      {
        event_id: 'evt_1',
        station_id: 'S1',
        amount: 100,
        status: 'approved',
        created_at: '2026-05-16T10:00:00Z',
      },
      {
        event_id: 'evt_2',
        station_id: 'S1',
        amount: 200,
        status: 'approved',
        created_at: '2026-05-16T10:01:00Z',
      },
      {
        event_id: 'evt_1',
        station_id: 'S1',
        amount: 999,
        status: 'declined',
        created_at: '2026-05-16T10:02:00Z',
      },
    ];

    const response = await request(app.getHttpServer()).post('/transfers').send({ events });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ inserted: 2, duplicates: 1 });
    expect(await countTransferEvents(app)).toBe(2);

    const summary = await request(app.getHttpServer()).get('/stations/S1/summary').expect(200);
    expect(summary.body.total_approved_amount).toBe(300);
  });
});
