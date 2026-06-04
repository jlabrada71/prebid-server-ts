import type { OrtbBidRequest } from '../openrtb_ext/openrtb.js';
import type { PbsOrtbSeatBid } from './entities/index.js';
import type { Conversions } from '../currency/index.js';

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
