import type { PbsOrtbBid } from './entities/index.js';

export interface EventTrackingConfig {
  accountID: string;
  enabledForAccount: boolean;
  enabledForRequest: boolean;
  auctionTimestampMs: number;
  integrationType: string;
  externalURL: string;
}

export interface BidEvents {
  win?: string;
  imp?: string;
}

export class EventTracking {
  constructor(private readonly cfg: EventTrackingConfig) {}

  isEnabled(): boolean {
    return this.cfg.enabledForAccount && this.cfg.enabledForRequest;
  }

  makeBidExtEvents(bid: PbsOrtbBid, bidderName: string): BidEvents | null {
    if (!this.isEnabled()) return null;
    const base = `${this.cfg.externalURL}/event`;
    const common = `t=win&b=${bid.bid.id}&a=${this.cfg.accountID}&bidder=${bidderName}&ts=${this.cfg.auctionTimestampMs}`;
    return {
      win: `${base}?${common}&f=b`,
      imp: `${base}?${common.replace('t=win', 't=imp')}&f=b`,
    };
  }
}

export function createEventTracking(
  cfg: Partial<EventTrackingConfig> & { externalURL: string },
): EventTracking {
  return new EventTracking({
    accountID: cfg.accountID ?? '',
    enabledForAccount: cfg.enabledForAccount ?? false,
    enabledForRequest: cfg.enabledForRequest ?? false,
    auctionTimestampMs: cfg.auctionTimestampMs ?? Date.now(),
    integrationType: cfg.integrationType ?? '',
    externalURL: cfg.externalURL,
  });
}
