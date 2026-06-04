import type { OrtbBidRequest, OrtbBidResponse, OrtbSeatBid, OrtbBid } from '../openrtb_ext/openrtb.js';
import type { AdaptedBidder } from './bidder.js';
import type { MetricsEngine } from '../metrics/index.js';
import type { TargetDataConfig } from './targeting.js';
import type { Conversions } from '../currency/index.js';
import { ConstantRates } from '../currency/index.js';
import { TargetData } from './targeting.js';
import { TmaxTimeout } from '../errortypes/index.js';

export interface DebugLog {
  enabled: boolean;
  data: { request: string; response: string };
}

export interface BidderEntry {
  bidderName: string;
  bidderCoreName: string;
  adaptedBidder: AdaptedBidder;
}

export interface AuctionRequest {
  bidRequest: OrtbBidRequest;
  bidders: BidderEntry[];
  startTime: Date;
  account: { id: string };
  targeting?: TargetDataConfig;
  conversions?: Conversions;
}

export interface AuctionResponse {
  bidResponse: OrtbBidResponse;
  errors: Error[];
}

export interface Exchange {
  holdAuction(req: AuctionRequest, debugLog: DebugLog): Promise<AuctionResponse>;
}

interface ExchangeConfig {
  metricsEngine: MetricsEngine;
  externalURL: string;
}

export function createExchange(cfg: ExchangeConfig): Exchange {
  return {
    async holdAuction(req: AuctionRequest, _debugLog: DebugLog): Promise<AuctionResponse> {
      const { bidRequest, bidders, targeting } = req;
      const conversions: Conversions = req.conversions ?? new ConstantRates();
      const tmax = bidRequest.tmax ?? 0;
      const allErrors: Error[] = [];

      if (bidders.length === 0) {
        return { bidResponse: { id: bidRequest.id, seatbid: [], cur: 'USD' }, errors: [] };
      }

      const controller = new AbortController();
      let tmaxTimer: ReturnType<typeof setTimeout> | null = null;
      if (tmax > 0) {
        tmaxTimer = setTimeout(
          () => controller.abort(new TmaxTimeout(`tmax ${tmax}ms exceeded`)),
          tmax,
        );
      }

      const bidderResults = await Promise.allSettled(
        bidders.map((entry) =>
          entry.adaptedBidder.requestBid(
            {
              bidRequest,
              bidderName: entry.bidderName,
              bidderCoreName: entry.bidderCoreName,
              isRequestAlias: entry.bidderName !== entry.bidderCoreName,
            },
            conversions,
            { accountDebugAllowed: false, responseDebugAllowed: false, bidAdjustments: {}, tmaxMs: tmax },
            controller.signal,
          ),
        ),
      );

      if (tmaxTimer !== null) clearTimeout(tmaxTimer);

      const targetData = targeting ? new TargetData(targeting) : null;
      const seatBids: OrtbSeatBid[] = [];

      for (let i = 0; i < bidderResults.length; i++) {
        const entry = bidders[i]!;
        const result = bidderResults[i]!;

        if (result.status === 'rejected') {
          allErrors.push(result.reason instanceof Error ? result.reason : new Error(String(result.reason)));
          continue;
        }

        for (const error of result.value.errors) {
          allErrors.push(error);
        }

        for (const pbsSeatBid of result.value.seatBids) {
          if (pbsSeatBid.bids.length === 0) continue;

          const ortbBids: OrtbBid[] = pbsSeatBid.bids.map((pbsBid) => {
            const bid = { ...pbsBid.bid };
            if (targetData) {
              const keys = targetData.buildTargetingKeys(pbsBid, entry.bidderName, true);
              if (Object.keys(keys).length > 0) {
                bid.ext = {
                  ...(bid.ext ?? {}),
                  prebid: { ...((bid.ext?.['prebid'] as object) ?? {}), targeting: keys },
                };
              }
            }
            return bid;
          });

          seatBids.push({ bid: ortbBids, seat: entry.bidderName });
        }
      }

      return { bidResponse: { id: bidRequest.id, seatbid: seatBids, cur: 'USD' }, errors: allErrors };
    },
  };
}
