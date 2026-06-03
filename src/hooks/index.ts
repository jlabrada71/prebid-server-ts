export const Stage = {
  Entrypoint: 'entrypoint',
  RawAuctionRequest: 'raw_auction_request',
  ProcessedAuctionRequest: 'processed_auction_request',
  BidderRequest: 'bidder_request',
  RawBidderResponse: 'raw_bidder_response',
  AllProcessedBidResponses: 'all_processed_bid_responses',
  AuctionResponse: 'auction_response',
  Exitpoint: 'exitpoint',
} as const;
export type Stage = (typeof Stage)[keyof typeof Stage];

export interface HookGroup<T> {
  timeoutMs: number;
  hooks: T[];
}

export type HookPlan<T> = HookGroup<T>[];

export interface ExecutionPlanBuilder {
  planForEntrypointStage(endpoint: string): HookPlan<unknown>;
  planForRawAuctionStage(endpoint: string, account: object): HookPlan<unknown>;
  planForProcessedAuctionStage(endpoint: string, account: object): HookPlan<unknown>;
  planForBidderRequestStage(endpoint: string, account: object): HookPlan<unknown>;
  planForRawBidderResponseStage(endpoint: string, account: object): HookPlan<unknown>;
  planForAllProcessedBidResponsesStage(endpoint: string, account: object): HookPlan<unknown>;
  planForAuctionResponseStage(endpoint: string, account: object): HookPlan<unknown>;
  planForExitpointStage(endpoint: string, account: object): HookPlan<unknown>;
}

export class EmptyPlanBuilder implements ExecutionPlanBuilder {
  planForEntrypointStage(_endpoint: string): HookPlan<unknown> { return []; }
  planForRawAuctionStage(_endpoint: string, _account: object): HookPlan<unknown> { return []; }
  planForProcessedAuctionStage(_endpoint: string, _account: object): HookPlan<unknown> { return []; }
  planForBidderRequestStage(_endpoint: string, _account: object): HookPlan<unknown> { return []; }
  planForRawBidderResponseStage(_endpoint: string, _account: object): HookPlan<unknown> { return []; }
  planForAllProcessedBidResponsesStage(_endpoint: string, _account: object): HookPlan<unknown> { return []; }
  planForAuctionResponseStage(_endpoint: string, _account: object): HookPlan<unknown> { return []; }
  planForExitpointStage(_endpoint: string, _account: object): HookPlan<unknown> { return []; }
}
