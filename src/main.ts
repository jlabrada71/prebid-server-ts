import { join } from 'node:path';
import { loadConfig, loadBidderInfos } from './config/index.js';
import { createExchange } from './exchange/exchange.js';
import { NullAdaptedBidder, HttpAdaptedBidder } from './exchange/bidder.js';
import { NoopMetricsEngine } from './metrics/index.js';
import { NoopRunner } from './analytics/index.js';
import { RateConverter } from './currency/index.js';
import { InMemoryFetcher } from './stored_requests/index.js';
import { createRouter } from './router/index.js';
import { listen } from './server/index.js';
import { AppnexusBidder } from './adapters/appnexus/index.js';
import { RubiconBidder } from './adapters/rubicon/index.js';
import type { AdaptedBidder } from './exchange/bidder.js';
import type { BidderInfos } from './config/bidder_info.js';

function buildAdapterMap(bidderInfos: BidderInfos): Map<string, AdaptedBidder> {
  const map = new Map<string, AdaptedBidder>();
  for (const [name, info] of Object.entries(bidderInfos)) {
    if (info.disabled) continue;
    if (name === 'appnexus') {
      const endpoint = info.endpoint !== '' ? info.endpoint : 'http://ib.adnxs.com/openrtb2';
      map.set(name, new HttpAdaptedBidder(new AppnexusBidder(), endpoint));
    } else if (name === 'rubicon') {
      const endpoint =
        info.endpoint !== ''
          ? info.endpoint
          : 'https://exapi-us-east.rubiconproject.com/a/api/exchange.json';
      const xapiUser =
        (info as Record<string, unknown>)['xapiUsername'] as string | undefined ?? '';
      const xapiPass =
        (info as Record<string, unknown>)['xapiPassword'] as string | undefined ?? '';
      map.set(name, new HttpAdaptedBidder(new RubiconBidder(endpoint, xapiUser, xapiPass), endpoint));
    } else {
      map.set(name, new NullAdaptedBidder());
    }
  }
  return map;
}

async function main(): Promise<void> {
  const cfg = loadConfig({
    port: process.env['PORT'] ? Number(process.env['PORT']) : undefined,
    externalUrl: process.env['EXTERNAL_URL'],
  });

  const bidderInfos = loadBidderInfos(join(process.cwd(), 'static', 'bidder-info'));
  const adapterMap = buildAdapterMap(bidderInfos);

  const metricsEngine = new NoopMetricsEngine();
  const analyticsRunner = new NoopRunner();

  const rateConverter = new RateConverter({
    fetchUrl: cfg.currencyConverter.fetchUrl,
    fetchIntervalSeconds: cfg.currencyConverter.fetchIntervalSeconds,
    fetchTimeoutMilliseconds: cfg.currencyConverter.fetchTimeoutMilliseconds,
    staleRatesSeconds: cfg.currencyConverter.staleRatesSeconds,
  });
  rateConverter.start();

  const exchange = createExchange({ metricsEngine, externalURL: cfg.externalUrl });
  const storedRequests = new InMemoryFetcher({}, {}, {});
  const app = await createRouter({ cfg, bidderInfos, exchange, adapterMap, analyticsRunner, metricsEngine, storedRequests });

  await listen(cfg, app);
  console.log(`prebid-server-node listening on port ${cfg.port}`);

  process.on('SIGTERM', async () => {
    rateConverter.stop();
    await app.close();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error('fatal:', err);
  process.exit(1);
});
