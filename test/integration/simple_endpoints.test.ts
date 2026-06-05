import { createRouter } from '../../src/router/index';
import { loadConfig } from '../../src/config/index';
import { createExchange } from '../../src/exchange/exchange';
import { NoopMetricsEngine } from '../../src/metrics/index';
import { NoopRunner } from '../../src/analytics/index';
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
