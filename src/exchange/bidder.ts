import type { OrtbBidRequest } from '../openrtb_ext/openrtb.js';
import type { PbsOrtbSeatBid } from './entities/index.js';
import type { Conversions } from '../currency/index.js';
import got from 'got';
import type { Bidder } from '../adapters/index.js';

export interface BidderRequest {
  bidRequest: OrtbBidRequest;
  bidderName: string;
  bidderCoreName: string;
  isRequestAlias: boolean;
}

export interface BidRequestOptions {
  accountDebugAllowed: boolean;
  responseDebugAllowed: boolean;
  bidAdjustments: Record<string, number>;
  tmaxMs: number;
}

export interface AdaptedBidder {
  requestBid(
    req: BidderRequest,
    conversions: Conversions,
    opts: BidRequestOptions,
    signal: AbortSignal,
  ): Promise<{ seatBids: PbsOrtbSeatBid[]; errors: Error[] }>;
}

export class NullAdaptedBidder implements AdaptedBidder {
  async requestBid(
    req: BidderRequest,
    _conversions: Conversions,
    _opts: BidRequestOptions,
    _signal: AbortSignal,
  ): Promise<{ seatBids: PbsOrtbSeatBid[]; errors: Error[] }> {
    return {
      seatBids: [{ bids: [], currency: 'USD', httpCalls: [], seat: req.bidderName }],
      errors: [],
    };
  }
}

export class HttpAdaptedBidder implements AdaptedBidder {
  constructor(
    private readonly bidder: Bidder,
    private readonly endpointURL: string,
  ) {}

  async requestBid(
    req: BidderRequest,
    _conversions: Conversions,
    _opts: BidRequestOptions,
    signal: AbortSignal,
  ): Promise<{ seatBids: PbsOrtbSeatBid[]; errors: Error[] }> {
    const requests = this.bidder.makeRequests(req.bidRequest, {});
    const results = await Promise.allSettled(
      requests.map((rd) =>
        got
          .post(rd.uri, {
            body: rd.body,
            ...(rd.headers !== undefined ? { headers: rd.headers } : {}),
            signal,
            throwHttpErrors: false,
          })
          .then((res) =>
            this.bidder.makeBids(req.bidRequest, rd, {
              status: res.statusCode,
              body: res.body,
              headers: Object.fromEntries(
                Object.entries(res.headers).map(([k, v]) => [k, String(v ?? '')]),
              ),
            }),
          ),
      ),
    );

    const seatBids: PbsOrtbSeatBid[] = [];
    const errors: Error[] = [];

    for (const result of results) {
      if (result.status === 'rejected') {
        errors.push(
          result.reason instanceof Error ? result.reason : new Error(String(result.reason)),
        );
      } else {
        for (const err of result.value.errors) errors.push(err);
        if (result.value.response.bids.length > 0) {
          seatBids.push({
            bids: result.value.response.bids.map((tb) => ({
              bid: tb.bid,
              bidType: tb.bidType,
              ...(tb.bidMeta !== undefined ? { bidMeta: tb.bidMeta } : {}),
              dealPriority: tb.dealPriority ?? 0,
              dealTierSatisfied: false,
              generatedBidID: '',
              originalBidCPM: tb.bid.price,
              originalBidCur: 'USD',
              targetBidderCode: req.bidderName,
              adapterCode: req.bidderCoreName,
            })),
            currency: result.value.response.currency,
            httpCalls: [],
            seat: req.bidderName,
          });
        }
      }
    }

    return { seatBids, errors };
  }
}
