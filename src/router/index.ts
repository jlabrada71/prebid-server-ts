import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import staticPlugin from '@fastify/static';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type { Configuration } from '../config/config.js';
import type { BidderInfos } from '../config/bidder_info.js';
import type { Exchange } from '../exchange/exchange.js';
import type { AdaptedBidder } from '../exchange/bidder.js';
import type { Runner } from '../analytics/index.js';
import type { MetricsEngine } from '../metrics/index.js';
import { buildSyncers } from '../usersync/index.js';
import { createStatusEndpoint } from '../endpoints/status.js';
import { createVersionEndpoint } from '../endpoints/version.js';
import { createBiddersEndpoint } from '../endpoints/info/bidders.js';
import { createBidderDetailEndpoint } from '../endpoints/info/bidder_detail.js';
import { createGetUIDsEndpoint } from '../endpoints/getuids.js';
import { createSetUIDEndpoint } from '../endpoints/setuid.js';
import { createCookieSyncEndpoint } from '../endpoints/cookie_sync.js';
import { createAuctionEndpoint } from '../endpoints/openrtb2/auction.js';
import { createAmpEndpoint } from '../endpoints/openrtb2/amp.js';
import { createVideoEndpoint } from '../endpoints/openrtb2/video.js';
import { createBiddersParamsEndpoint } from '../endpoints/bidder_params.js';
import { createEventEndpoint } from '../endpoints/events/event.js';
import { createVtrackEndpoint } from '../endpoints/events/vtrack.js';
import type { Fetcher } from '../stored_requests/index.js';
import { InMemoryFetcher } from '../stored_requests/index.js';

interface RouterDeps {
  cfg: Configuration;
  bidderInfos: BidderInfos;
  exchange: Exchange;
  adapterMap: Map<string, AdaptedBidder>;
  analyticsRunner: Runner;
  metricsEngine: MetricsEngine;
  storedRequests?: Fetcher;   // optional — required by AMP and video endpoints; defaults to empty InMemoryFetcher
}

export async function createRouter(deps: RouterDeps): Promise<FastifyInstance> {
  const { cfg, bidderInfos, exchange, adapterMap, analyticsRunner, metricsEngine } = deps;
  const storedRequests: Fetcher = deps.storedRequests ?? new InMemoryFetcher({}, {}, {});

  const app = Fastify({ logger: false });

  await app.register(cors, {
    credentials: true,
    origin: true,
    allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept'],
  });

  await app.register(cookie);

  const __filename = fileURLToPath(import.meta.url);
  const __rootDir = dirname(dirname(dirname(__filename))); // src/router/ -> src/ -> project root
  await app.register(staticPlugin, {
    root: join(__rootDir, 'static'),
    prefix: '/static/',
  });

  const schemaDir = join(__rootDir, 'static', 'bidder-params');
  const biddersParamsHandler = await createBiddersParamsEndpoint(schemaDir);

  const syncersByBidder = buildSyncers(bidderInfos);
  const cookieName = cfg.hostCookie.cookieName;

  app.get('/status', createStatusEndpoint(cfg.statusResponse));
  app.get('/version', createVersionEndpoint());
  app.get('/info/bidders', createBiddersEndpoint(bidderInfos));
  app.get<{ Params: { bidderName: string } }>(
    '/info/bidders/:bidderName',
    createBidderDetailEndpoint(bidderInfos),
  );
  app.get('/getuids', createGetUIDsEndpoint(cookieName));
  app.get('/setuid', createSetUIDEndpoint(cookieName, cfg.hostCookie.ttlDays, syncersByBidder));
  app.post('/cookie_sync', createCookieSyncEndpoint(cookieName, syncersByBidder, cfg.externalUrl));
  app.post(
    '/openrtb2/auction',
    createAuctionEndpoint({ exchange, adapterMap, analyticsRunner, metricsEngine, maxRequestSize: cfg.maxRequestSize }),
  );

  app.get('/bidders/params', biddersParamsHandler);
  app.get('/event', createEventEndpoint());
  app.post('/vtrack', createVtrackEndpoint());

  app.get('/openrtb2/amp', createAmpEndpoint({
    exchange, adapterMap, storedRequests, analyticsRunner, metricsEngine,
    maxRequestSize: cfg.maxRequestSize,
  }));
  app.post('/openrtb2/video', createVideoEndpoint({
    exchange, adapterMap, analyticsRunner, metricsEngine,
    maxRequestSize: cfg.maxRequestSize,
  }));

  return app;
}
