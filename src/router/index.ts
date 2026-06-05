import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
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

interface RouterDeps {
  cfg: Configuration;
  bidderInfos: BidderInfos;
  exchange: Exchange;
  adapterMap: Map<string, AdaptedBidder>;
  analyticsRunner: Runner;
  metricsEngine: MetricsEngine;
}

export async function createRouter(deps: RouterDeps): Promise<FastifyInstance> {
  const { cfg, bidderInfos, exchange, adapterMap, analyticsRunner, metricsEngine } = deps;

  const app = Fastify({ logger: false });

  await app.register(cors, {
    credentials: true,
    origin: true,
    allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept'],
  });

  await app.register(cookie);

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

  return app;
}
