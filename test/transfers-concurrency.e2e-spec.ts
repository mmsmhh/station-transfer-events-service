import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { countTransferEvents, createTestApp, truncateTransferEvents } from './setup-app';

describe('POST /transfers — concurrency', () => {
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

  it('20 concurrent POSTs of the same 10 events result in exactly 10 stored rows', async () => {
    const events = Array.from({ length: 10 }, (_, index) => ({
      event_id: `evt_concurrent_${index}`,
      station_id: 'S1',
      amount: 10,
      status: 'approved',
      created_at: '2026-05-16T10:00:00Z',
    }));

    const concurrentRequests = Array.from({ length: 20 }, () =>
      request(app.getHttpServer()).post('/transfers').send({ events }),
    );

    const responses = await Promise.all(concurrentRequests);

    for (const response of responses) {
      expect(response.status).toBe(200);
    }

    const totalInserted = responses.reduce(
      (sum, response) => sum + (response.body.inserted as number),
      0,
    );
    const totalDuplicates = responses.reduce(
      (sum, response) => sum + (response.body.duplicates as number),
      0,
    );

    expect(totalInserted).toBe(10);
    expect(totalInserted + totalDuplicates).toBe(20 * 10);

    expect(await countTransferEvents(app)).toBe(10);

    const summary = await request(app.getHttpServer()).get('/stations/S1/summary').expect(200);
    expect(summary.body).toEqual({
      station_id: 'S1',
      total_approved_amount: 100,
      events_count: 10,
    });
  });

  it('overlapping concurrent batches (partial overlap) preserve exactly-once semantics', async () => {
    const makeEvent = (index: number) => ({
      event_id: `evt_overlap_${index}`,
      station_id: 'S2',
      amount: 5,
      status: 'approved',
      created_at: '2026-05-16T11:00:00Z',
    });

    // 10 concurrent batches, each posting a sliding window of 10 events
    // covering ids 0..19. Every id appears in multiple batches.
    const concurrentRequests = Array.from({ length: 10 }, (_, batchIndex) => {
      const events = Array.from({ length: 10 }, (_, offset) => makeEvent(batchIndex + offset));
      return request(app.getHttpServer()).post('/transfers').send({ events });
    });

    const responses = await Promise.all(concurrentRequests);

    for (const response of responses) {
      expect(response.status).toBe(200);
    }

    const totalInserted = responses.reduce(
      (sum, response) => sum + (response.body.inserted as number),
      0,
    );

    // 19 unique ids (0..18) appeared, regardless of how they raced
    expect(totalInserted).toBe(19);
    expect(await countTransferEvents(app)).toBe(19);

    const summary = await request(app.getHttpServer()).get('/stations/S2/summary').expect(200);
    expect(summary.body.events_count).toBe(19);
    expect(summary.body.total_approved_amount).toBe(95);
  });
});
