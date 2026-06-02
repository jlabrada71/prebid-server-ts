import type { ExtBidderMessage, ExtHttpCall, NonBid } from './bid.js';

export interface ExtBidResponsePrebid {
  auctiontimestamp?: number;
}

export interface ExtBidResponseDebug {
  httpcalls?: Record<string, ExtHttpCall[]>;
  resolvedRequest?: unknown;
}

export interface ExtBidResponse {
  prebid?: ExtBidResponsePrebid;
  errors?: Record<string, ExtBidderMessage[]>;
  warnings?: Record<string, ExtBidderMessage[]>;
  debug?: ExtBidResponseDebug;
  responsetimemillis?: Record<string, number>;
  nonbids?: Record<string, NonBid[]>;
}
