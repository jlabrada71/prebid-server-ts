import { createRouter } from '../../src/router/index';
import { loadConfig } from '../../src/config/index';
import { createExchange } from '../../src/exchange/exchange';
import { NullAdaptedBidder } from '../../src/exchange/bidder';
import { InMemoryFetcher } from '../../src/stored_requests/index';
import { NoopMetricsEngine } from '../../src/metrics/index';
import { NoopRunner } from '../../src/analytics/index';
import type { FastifyInstance } from 'fastify';

let app: FastifyInstance;

beforeAll(async () => {
  const cfg = loadConfig({});
  const exchange = createExchange({ metricsEngine: new NoopMetricsEngine(), externalURL: '' });

  app = await createRouter({
    cfg,
    bidderInfos: {},
    exchange,
    adapterMap: new Map([['appnexus', new NullAdaptedBidder()]]),
    analyticsRunner: new NoopRunner(),
    metricsEngine: new NoopMetricsEngine(),
    storedRequests: new InMemoryFetcher({}, {}, {}),
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

describe('POST /openrtb2/video', () => {
  it('returns 400 when request id is missing', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/openrtb2/video',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imp: [{ id: 'imp-1', video: { mimes: ['video/mp4'] } }] }),
    });
    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body) as { message: string };
    expect(body.message).toContain('request.id');
  });

  it('returns 200 with bid response for a valid video request', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/openrtb2/video',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'video-req-1',
        imp: [
          {
            id: 'imp-1',
            video: { mimes: ['video/mp4'] },
            ext: { prebid: { bidder: { appnexus: { placementId: 1 } } } },
          },
        ],
      }),
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { id: string; seatbid: unknown[] };
    expect(body.id).toBe('video-req-1');
    expect(Array.isArray(body.seatbid)).toBe(true);
  });
});
