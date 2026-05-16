import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createTestApp, truncateTransferEvents } from './setup-app';

describe('GET /stations/:station_id/summary', () => {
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

  it('totals only approved events and counts all statuses', async () => {
    const events = [
      {
        event_id: 'a',
        station_id: 'S1',
        amount: 100,
        status: 'approved',
        created_at: '2026-05-16T10:00:00Z',
      },
      {
        event_id: 'b',
        station_id: 'S1',
        amount: 50,
        status: 'declined',
        created_at: '2026-05-16T10:01:00Z',
      },
      {
        event_id: 'c',
        station_id: 'S1',
        amount: 25.25,
        status: 'approved',
        created_at: '2026-05-16T10:02:00Z',
      },
      {
        event_id: 'd',
        station_id: 'S1',
        amount: 300,
        status: 'pending',
        created_at: '2026-05-16T10:03:00Z',
      },
    ];

    await request(app.getHttpServer()).post('/transfers').send({ events }).expect(200);

    const response = await request(app.getHttpServer()).get('/stations/S1/summary');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      station_id: 'S1',
      total_approved_amount: 125.25,
      events_count: 4,
    });
  });

  it('produces the same summary regardless of the order events arrive in', async () => {
    const orderedEvents = [
      {
        event_id: 'a',
        station_id: 'S2',
        amount: 100,
        status: 'approved',
        created_at: '2026-05-16T10:00:00Z',
      },
      {
        event_id: 'b',
        station_id: 'S2',
        amount: 50,
        status: 'approved',
        created_at: '2026-05-16T10:01:00Z',
      },
      {
        event_id: 'c',
        station_id: 'S2',
        amount: 75,
        status: 'approved',
        created_at: '2026-05-16T10:02:00Z',
      },
    ];

    await request(app.getHttpServer())
      .post('/transfers')
      .send({ events: orderedEvents })
      .expect(200);
    const ascendingSummary = await request(app.getHttpServer())
      .get('/stations/S2/summary')
      .expect(200);

    await truncateTransferEvents(app);

    const shuffledEvents = [orderedEvents[2], orderedEvents[0], orderedEvents[1]];
    await request(app.getHttpServer())
      .post('/transfers')
      .send({ events: shuffledEvents })
      .expect(200);
    const shuffledSummary = await request(app.getHttpServer())
      .get('/stations/S2/summary')
      .expect(200);

    expect(shuffledSummary.body).toEqual(ascendingSummary.body);
    expect(shuffledSummary.body.total_approved_amount).toBe(225);
    expect(shuffledSummary.body.events_count).toBe(3);
  });

  it('returns 200 with zeros for a station that has no recorded events', async () => {
    const response = await request(app.getHttpServer()).get('/stations/NEVER_SEEN/summary');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      station_id: 'NEVER_SEEN',
      total_approved_amount: 0,
      events_count: 0,
    });
  });
});
