export interface ExtBidderMessage {
  bidder: string;
  code: number;
  message: string;
}

export interface ExtHttpCall {
  uri: string;
  requestBody: string;
  requestHeaders?: Record<string, string[]>;
  responseBody: string;
  status: number;
}

export interface NonBid {
  impId: string;
  statusCode: number;
  ext?: {
    prebid?: {
      bid?: Record<string, unknown>;
    };
  };
}

export interface ExtBid {
  prebid?: {
    type?: string;
    targeting?: Record<string, string>;
    cache?: {
      bids?: { cacheId: string; url: string };
      vastXml?: { cacheId: string; url: string };
    };
    events?: {
      win?: string;
      imp?: string;
    };
    meta?: Record<string, unknown>;
    bidid?: string;
  };
}
