import type { OrtbBid } from '../../openrtb_ext/openrtb.js';
import type { BidType } from '../../adapters/index.js';
import type { ExtHttpCall, NonBid } from '../../openrtb_ext/bid.js';

export type { BidType };

export interface PbsOrtbBid {
  bid: OrtbBid;
  bidType: BidType;
  bidMeta?: Record<string, unknown>;
  bidTargets?: Record<string, string>;
  bidEvents?: { win?: string; imp?: string };
  dealPriority: number;
  dealTierSatisfied: boolean;
  generatedBidID: string;
  originalBidCPM: number;
  originalBidCur: string;
  targetBidderCode: string;
  adapterCode: string;
}

export interface PbsOrtbSeatBid {
  bids: PbsOrtbBid[];
  currency: string;
  httpCalls: ExtHttpCall[];
  seat: string;
  nonBids?: NonBid[];
}
