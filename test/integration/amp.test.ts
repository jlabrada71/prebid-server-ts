import { createRouter } from '../../src/router/index';
import { loadConfig } from '../../src/config/index';
import { createExchange } from '../../src/exchange/exchange';
import { NullAdaptedBidder } from '../../src/exchange/bidder';
import { InMemoryFetcher } from '../../src/stored_requests/index';
import { NoopMetricsEngine } from '../../src/metrics/index';
import { NoopRunner } from '../../src/analytics/index';
import type { FastifyInstance } from 'fastify';

let app: FastifyInstance;

const STORED_REQUEST_ID = 'amp-test-req';
const STORED_REQUEST = {
  id: STORED_REQUEST_ID,
  imp: [
    {
      id: 'imp-1',
      banner: { w: 300, h: 250 },
      ext: { prebid: { bidder: { appnexus: { placementId: 1 } } } },
    },
  ],
};

beforeAll(async () => {
  const cfg = loadConfig({});
  const exchange = createExchange({ metricsEngine: new NoopMetricsEngine(), externalURL: '' });
  const storedRequests = new InMemoryFetcher({ [STORED_REQUEST_ID]: STORED_REQUEST }, {}, {});

  app = await createRouter({
    cfg,
    bidderInfos: {},
    exchange,
    adapterMap: new Map([['appnexus', new NullAdaptedBidder()]]),
    analyticsRunner: new NoopRunner(),
    metricsEngine: new NoopMetricsEngine(),
    storedRequests,
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

describe('GET /openrtb2/amp', () => {
  it('returns 400 when tag_id is missing', async () => {
    const res = await app.inject({ method: 'GET', url: '/openrtb2/amp' });
    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body) as { message: string };
    expect(body.message).toContain('tag_id');
  });

  it('returns 400 when tag_id does not match a stored request', async () => {
    const res = await app.inject({ method: 'GET', url: '/openrtb2/amp?tag_id=nonexistent' });
    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body) as { message: string };
    expect(body.message).toContain('stored request not found');
  });

  it('returns 200 with targeting and ortb2 keys for a known tag_id', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/openrtb2/amp?tag_id=${STORED_REQUEST_ID}`,
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { targeting: unknown; ortb2: unknown };
    expect(typeof body.targeting).toBe('object');
    expect(typeof body.ortb2).toBe('object');
  });
});
