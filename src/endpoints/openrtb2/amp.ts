import type { FastifyRequest, FastifyReply } from 'fastify';
import type { Exchange, AuctionRequest, BidderEntry } from '../../exchange/exchange.js';
import type { AdaptedBidder } from '../../exchange/bidder.js';
import type { Runner } from '../../analytics/index.js';
import type { MetricsEngine } from '../../metrics/index.js';
import type { OrtbBidRequest } from '../../openrtb_ext/openrtb.js';
import type { Fetcher } from '../../stored_requests/index.js';

interface AmpEndpointDeps {
  exchange: Exchange;
  adapterMap: Map<string, AdaptedBidder>;
  storedRequests: Fetcher;
  analyticsRunner: Runner;
  metricsEngine: MetricsEngine;
  maxRequestSize: number;
}

interface AmpResponse {
  targeting: Record<string, string>;
  ortb2: { ext: Record<string, unknown> };
}

interface AmpQuerystring {
  tag_id?: string;
  account?: string;
  consent_string?: string;
  gdpr_consent?: string;
  debug?: string;
  w?: string;
  h?: string;
  timeout?: string;
}

function extractBidders(
  bidRequest: OrtbBidRequest,
  adapterMap: Map<string, AdaptedBidder>,
): BidderEntry[] {
  const seen = new Set<string>();
  const entries: BidderEntry[] = [];

  for (const imp of bidRequest.imp) {
    const ext = imp.ext as Record<string, unknown> | undefined;
    if (!ext) continue;
    for (const key of Object.keys(ext)) {
      if (key === 'prebid' || key === 'context' || key === 'data') continue;
      if (seen.has(key)) continue;
      const adapter = adapterMap.get(key);
      if (!adapter) continue;
      seen.add(key);
      entries.push({ bidderName: key, bidderCoreName: key, adaptedBidder: adapter });
    }
  }

  // If no bidders found in imp.ext, fan out to all adapters
  if (entries.length === 0) {
    for (const [name, adapter] of adapterMap.entries()) {
      entries.push({ bidderName: name, bidderCoreName: name, adaptedBidder: adapter });
    }
  }

  return entries;
}

export function createAmpEndpoint(deps: AmpEndpointDeps) {
  return async (req: FastifyRequest<{ Querystring: AmpQuerystring }>, reply: FastifyReply): Promise<void> => {
    const startTime = new Date();
    const query = req.query;

    // 1. Require tag_id
    const { tag_id } = query;
    if (!tag_id) {
      await reply.code(400).send({ message: 'AMP requests require an AMP tag_id' });
      return;
    }

    // 2. Fetch stored request
    const fetchResult = await deps.storedRequests.fetchRequests([tag_id], []);
    const storedJSON = fetchResult.requestData[tag_id];
    if (!storedJSON) {
      await reply.code(400).send({ message: 'stored request not found' });
      return;
    }

    // 3. Parse stored JSON as the bid request
    let bidRequest: OrtbBidRequest;
    try {
      bidRequest = JSON.parse(storedJSON) as OrtbBidRequest;
    } catch {
      await reply.code(400).send({ message: 'stored request is not valid JSON' });
      return;
    }

    // 4. Inject AMP targeting defaults if ext.prebid.targeting absent
    const extAsRecord = bidRequest.ext as Record<string, unknown> | undefined;
    const prebid = extAsRecord?.['prebid'] as Record<string, unknown> | undefined;
    if (!prebid?.['targeting']) {
      (bidRequest as unknown as Record<string, unknown>)['ext'] = {
        ...(extAsRecord ?? {}),
        prebid: {
          ...(prebid ?? {}),
          targeting: { pricegranularity: 'med', includewinners: true, includebidderkeys: false },
          cache: { bids: {} },
        },
      };
    }

    // 5. Override tmax if ?timeout= present
    if (query.timeout) {
      const parsedTimeout = parseInt(query.timeout, 10);
      if (!isNaN(parsedTimeout)) {
        bidRequest.tmax = parsedTimeout;
      }
    }

    // 6. Build BidderEntry[] from adapterMap
    const bidders = extractBidders(bidRequest, deps.adapterMap);

    // 7. Run auction
    const auctionReq: AuctionRequest = {
      bidRequest,
      bidders,
      startTime,
      account: { id: query.account ?? '' },
    };

    const auctionResp = await deps.exchange.holdAuction(auctionReq, {
      enabled: query.debug === '1',
      data: { request: '', response: '' },
    });

    // 8. Flatten targeting from all winning bids
    const flatTargeting: Record<string, string> = {};
    for (const seatBid of auctionResp.bidResponse.seatbid ?? []) {
      for (const bid of seatBid.bid ?? []) {
        const bidExt = bid.ext as Record<string, unknown> | undefined;
        const prebidExt = bidExt?.['prebid'] as Record<string, unknown> | undefined;
        const targeting = prebidExt?.['targeting'] as Record<string, unknown> | undefined;
        if (targeting) {
          for (const [k, v] of Object.entries(targeting)) {
            flatTargeting[k] = String(v);
          }
        }
      }
    }

    // 9. Build AmpResponse
    const ampResponse: AmpResponse = {
      targeting: flatTargeting,
      ortb2: { ext: (auctionResp.bidResponse.ext ?? {}) as Record<string, unknown> },
    };

    // 10. Log analytics
    deps.analyticsRunner.logAmpObject({
      status: 200,
      errors: auctionResp.errors,
      startTime,
      auctionResponse: auctionResp.bidResponse,
      ampTargetingValues: flatTargeting,
    });

    // 11. Send response
    await reply.header('Content-Type', 'application/json').send(JSON.stringify(ampResponse));
  };
}
