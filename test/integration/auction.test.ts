import { createRouter } from '../../src/router/index';
import { loadConfig } from '../../src/config/index';
import { createExchange } from '../../src/exchange/exchange';
import { NullAdaptedBidder } from '../../src/exchange/bidder';
import { NoopMetricsEngine } from '../../src/metrics/index';
import { NoopRunner } from '../../src/analytics/index';
import { InMemoryFetcher } from '../../src/stored_requests/index';
import type { FastifyInstance } from 'fastify';
import type { OrtbBidResponse } from '../../src/openrtb_ext/openrtb';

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

const validRequest = {
  id: 'test-req-1',
  imp: [{ id: 'imp-1', banner: { w: 300, h: 250 } }],
  site: { publisher: { id: 'pub-1' } },
};

describe('POST /openrtb2/auction', () => {
  it('returns 200 with a bid response for a valid request', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/openrtb2/auction',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validRequest),
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as OrtbBidResponse;
    expect(body.id).toBe('test-req-1');
  });

  it('returns 400 when id is missing', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/openrtb2/auction',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imp: [{ id: 'imp-1' }] }),
    });
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 when imp array is empty', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/openrtb2/auction',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'req-1', imp: [] }),
    });
    expect(res.statusCode).toBe(400);
  });

  it('response id matches request id', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/openrtb2/auction',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...validRequest, id: 'custom-id-456' }),
    });
    const body = JSON.parse(res.body) as OrtbBidResponse;
    expect(body.id).toBe('custom-id-456');
  });

  it('returns seatbid array in response', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/openrtb2/auction',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validRequest),
    });
    const body = JSON.parse(res.body) as OrtbBidResponse;
    expect(Array.isArray(body.seatbid ?? [])).toBe(true);
  });
});

describe('ENDP-15: CORS headers', () => {
  it('reflects Access-Control-Allow-Origin from request Origin', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/openrtb2/auction',
      headers: {
        'Content-Type': 'application/json',
        'Origin': 'https://example.com',
      },
      body: JSON.stringify(validRequest),
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('https://example.com');
  });
});
