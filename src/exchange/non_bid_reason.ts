import { ErrorCode, readCode } from '../errortypes/index.js';
import type { PbsOrtbBid } from './entities/index.js';
import type { NonBid } from '../openrtb_ext/bid.js';

export const NonBidReason = {
  ErrorGeneral: 100,
  ErrorTimeout: 101,
  ErrorBidderUnreachable: 103,
  ResponseRejectedGeneral: 300,
  ResponseRejectedBelowFloor: 301,
  ResponseRejectedCategoryMappingInvalid: 303,
  ResponseRejectedBelowDealFloor: 304,
  ResponseRejectedCreativeSizeNotAllowed: 351,
  ResponseRejectedCreativeNotSecure: 352,
} as const;
export type NonBidReason = (typeof NonBidReason)[keyof typeof NonBidReason];

export function errorToNonBidReason(err: unknown): NonBidReason {
  const code = readCode(err);
  if (code === ErrorCode.Timeout || code === ErrorCode.TmaxTimeout) return NonBidReason.ErrorTimeout;
  return NonBidReason.ErrorGeneral;
}

export class SeatNonBidBuilder {
  private readonly data: Record<string, NonBid[]> = {};

  rejectBid(bid: PbsOrtbBid | null, reason: NonBidReason, seat: string): void {
    if (bid === null) return;
    if (!this.data[seat]) this.data[seat] = [];
    this.data[seat]!.push({ impId: bid.bid.impid, statusCode: reason });
  }

  rejectImps(impIds: string[], reason: NonBidReason, seat: string): void {
    if (!this.data[seat]) this.data[seat] = [];
    for (const impId of impIds) {
      this.data[seat]!.push({ impId, statusCode: reason });
    }
  }

  build(): Record<string, NonBid[]> {
    return { ...this.data };
  }
}
