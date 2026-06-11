import type { FastifyRequest, FastifyReply } from 'fastify';
import type { Exchange, AuctionRequest, BidderEntry } from '../../exchange/exchange.js';
import type { AdaptedBidder } from '../../exchange/bidder.js';
import type { Runner } from '../../analytics/index.js';
import type { MetricsEngine } from '../../metrics/index.js';
import type { OrtbBidRequest } from '../../openrtb_ext/openrtb.js';
import { BadInput } from '../../errortypes/index.js';

interface VideoEndpointDeps {
  exchange: Exchange;
  adapterMap: Map<string, AdaptedBidder>;
  analyticsRunner: Runner;
  metricsEngine: MetricsEngine;
  maxRequestSize: number;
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

export function createVideoEndpoint(deps: VideoEndpointDeps) {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const startTime = new Date();

    let bidRequest: OrtbBidRequest;
    try {
      const body = req.body;
      if (!body || typeof body !== 'object') {
        throw new BadInput('request body is required');
      }
      bidRequest = body as OrtbBidRequest;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'invalid request body';
      await reply.code(400).send({ message: msg });
      return;
    }

    if (!bidRequest.id) {
      await reply.code(400).send({ message: 'request.id is required' });
      return;
    }
    if (!bidRequest.imp || bidRequest.imp.length === 0) {
      await reply.code(400).send({ message: 'request.imp is required' });
      return;
    }

    // Apply video defaults: ensure each imp has a video object
    bidRequest.imp = bidRequest.imp.map((imp) => ({
      ...imp,
      video: imp.video ?? { mimes: ['video/mp4'] },
    }));

    const bidders = extractBidders(bidRequest, deps.adapterMap);

    const auctionReq: AuctionRequest = {
      bidRequest,
      bidders,
      startTime,
      account: {
        id: bidRequest.site?.publisher?.id ?? bidRequest.app?.publisher?.id ?? '',
      },
    };

    const auctionResp = await deps.exchange.holdAuction(auctionReq, {
      enabled: bidRequest.test === 1,
      data: { request: '', response: '' },
    });

    deps.analyticsRunner.logVideoObject({
      status: 200,
      errors: auctionResp.errors,
      startTime,
      response: auctionResp.bidResponse,
    });

    await reply
      .header('Content-Type', 'application/json')
      .send(JSON.stringify(auctionResp.bidResponse));
  };
}
