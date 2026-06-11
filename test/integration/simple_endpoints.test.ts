import { createRouter } from '../../src/router/index';
import { loadConfig } from '../../src/config/index';
import { createExchange } from '../../src/exchange/exchange';
import { NoopMetricsEngine } from '../../src/metrics/index';
import { NoopRunner } from '../../src/analytics/index';
import { InMemoryFetcher } from '../../src/stored_requests/index';
import type { FastifyInstance } from 'fastify';

let app: FastifyInstance;

beforeAll(async () => {
  const cfg = loadConfig({});
  const bidderInfos = {
    appnexus: {
      endpoint: 'http://ib.adnxs.com/openrtb2',
      disabled: false,
      whiteLabelOnly: false,
      extraAdapterInfo: '',
      modifyingVastXmlAllowed: false,
      gvlVendorID: 32,
      geoscope: [],
      capabilities: { site: { mediaTypes: ['banner', 'video'] } },
    },
  };
  const exchange = createExchange({ metricsEngine: new NoopMetricsEngine(), externalURL: '' });

  app = await createRouter({
    cfg,
    bidderInfos,
    exchange,
    adapterMap: new Map(),
    analyticsRunner: new NoopRunner(),
    metricsEngine: new NoopMetricsEngine(),
    storedRequests: new InMemoryFetcher({}, {}, {}),
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

describe('GET /status', () => {
  it('returns 204 when statusResponse is empty', async () => {
    const res = await app.inject({ method: 'GET', url: '/status' });
    expect(res.statusCode).toBe(204);
  });
});

describe('GET /version', () => {
  it('returns JSON with version and revision fields', async () => {
    const res = await app.inject({ method: 'GET', url: '/version' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { version: string; revision: string };
    expect(body.version).toBeDefined();
    expect(body.revision).toBeDefined();
  });
});

describe('GET /info/bidders', () => {
  it('returns a JSON array containing appnexus', async () => {
    const res = await app.inject({ method: 'GET', url: '/info/bidders' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as string[];
    expect(Array.isArray(body)).toBe(true);
    expect(body).toContain('appnexus');
  });
});

describe('GET /info/bidders/:bidderName', () => {
  it('returns 200 for a known bidder', async () => {
    const res = await app.inject({ method: 'GET', url: '/info/bidders/appnexus' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { endpoint: string };
    expect(body.endpoint).toBe('http://ib.adnxs.com/openrtb2');
  });

  it('returns 404 for unknown bidder', async () => {
    const res = await app.inject({ method: 'GET', url: '/info/bidders/nosuchbidder' });
    expect(res.statusCode).toBe(404);
  });
});

describe('GET /getuids', () => {
  it('returns empty buyeruids when no cookie is set', async () => {
    const res = await app.inject({ method: 'GET', url: '/getuids' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { buyeruids: Record<string, string> };
    expect(body.buyeruids).toEqual({});
  });
});

describe('GET /bidders/params', () => {
  it('returns 200 JSON with bidder param schemas', async () => {
    const res = await app.inject({ method: 'GET', url: '/bidders/params' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('application/json');
    const body = JSON.parse(res.body) as Record<string, unknown>;
    // static/bidder-params/ has 263 files; at least appnexus must be present
    expect(typeof body['appnexus']).toBe('object');
  });
});

describe('GET /static/*', () => {
  it('returns 200 for a known static file', async () => {
    const res = await app.inject({ method: 'GET', url: '/static/index.html' });
    expect(res.statusCode).toBe(200);
  });
});

describe('GET /event', () => {
  it('returns 400 when t param is missing', async () => {
    const res = await app.inject({ method: 'GET', url: '/event?b=bid1&a=acc1' });
    expect(res.statusCode).toBe(400);
  });

  it('returns 204 when x is not 1', async () => {
    const res = await app.inject({ method: 'GET', url: '/event?t=win&b=bid1&a=acc1' });
    expect(res.statusCode).toBe(204);
  });

  it('returns 200 PNG when x=1', async () => {
    const res = await app.inject({ method: 'GET', url: '/event?t=win&b=bid1&a=acc1&x=1' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('image/png');
  });
});

describe('GET /setuid', () => {
  it('returns 400 when bidder param is missing', async () => {
    const res = await app.inject({ method: 'GET', url: '/setuid' });
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for unknown bidder (no syncer configured in test)', async () => {
    const res = await app.inject({ method: 'GET', url: '/setuid?bidder=appnexus&uid=abc123' });
    expect(res.statusCode).toBe(400);
    expect(res.body).toContain('appnexus');
  });
});

describe('POST /cookie_sync', () => {
  it('returns 200 JSON for a valid sync request', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/cookie_sync',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bidders: ['appnexus'], gdpr: 0 }),
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { status: string };
    expect(body.status).toBeDefined();
  });
});

describe('POST /vtrack', () => {
  it('returns 400 when account id is missing', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/vtrack',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body) as { message: string };
    expect(body.message).toContain('account id');
  });

  it('returns 200 with empty responses array for valid request', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/vtrack?a=test-account',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ puts: [] }),
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { responses: unknown[] };
    expect(Array.isArray(body.responses)).toBe(true);
  });
});
