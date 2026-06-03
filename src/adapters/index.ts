import type { OrtbBidRequest, OrtbBid } from '../openrtb_ext/openrtb.js';

export interface RequestData {
  method: string;
  uri: string;
  body?: string;
  headers?: Record<string, string>;
  impIDs?: string[];
}

export interface ResponseData {
  status: number;
  body: string;
  headers?: Record<string, string>;
}

export interface ExtraRequestInfo {
  globalPrivacyControlHeader?: string;
}

export type BidType = 'banner' | 'video' | 'audio' | 'native';

export interface TypedBid {
  bid: OrtbBid;
  bidType: BidType;
  bidMeta?: Record<string, unknown>;
  dealPriority?: number;
  seat?: string;
}

export interface BidderResponse {
  currency: string;
  bids: TypedBid[];
}

export function newBidderResponse(): BidderResponse {
  return { currency: 'USD', bids: [] };
}

export interface Bidder {
  makeRequests(request: OrtbBidRequest, reqInfo: ExtraRequestInfo): RequestData[];
  makeBids(internalRequest: OrtbBidRequest, externalRequest: RequestData, response: ResponseData): { response: BidderResponse; errors: Error[] };
}
