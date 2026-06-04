import { getPriceBucket } from './price_granularity.js';
import type { PriceGranularity } from './price_granularity.js';
import type { PbsOrtbBid } from './entities/index.js';

export const TargetingKey = {
  Pb: 'hb_pb',
  Bidder: 'hb_bidder',
  Size: 'hb_size',
  Deal: 'hb_deal',
  Cache: 'hb_cache_id',
  CacheHost: 'hb_cache_host',
  CachePath: 'hb_cache_path',
  Format: 'hb_format',
  Env: 'hb_env',
} as const;

export interface TargetDataConfig {
  priceGranularity: PriceGranularity;
  includeWinners: boolean;
  includeBidderKeys: boolean;
  includeFormat: boolean;
  prefix: string;
  cacheHost?: string;
  cachePath?: string;
}

export function makeHbSize(w: number | undefined, h: number | undefined): string {
  if (w !== undefined && h !== undefined && w > 0 && h > 0) return `${w}x${h}`;
  return '';
}

export class TargetData {
  constructor(private readonly cfg: TargetDataConfig) {}

  buildTargetingKeys(
    bid: PbsOrtbBid,
    bidderName: string,
    isOverallWinner: boolean,
  ): Record<string, string> {
    const keys: Record<string, string> = {};
    const { prefix, priceGranularity, includeWinners, includeBidderKeys } = this.cfg;
    const priceBucket = getPriceBucket(bid.bid.price, priceGranularity);

    const addKey = (base: string, value: string): void => {
      if (isOverallWinner && includeWinners) keys[`${prefix}_${base}`] = value;
      if (includeBidderKeys) keys[`${prefix}_${base}_${bidderName}`] = value;
    };

    addKey('pb', priceBucket);
    addKey('bidder', bidderName);

    const size = makeHbSize(bid.bid.w, bid.bid.h);
    if (size) addKey('size', size);

    if (bid.bid.dealid) addKey('deal', bid.bid.dealid);
    if (this.cfg.includeFormat) addKey('format', bid.bidType);
    if (this.cfg.cacheHost) addKey('cache_host', this.cfg.cacheHost);
    if (this.cfg.cachePath) addKey('cache_path', this.cfg.cachePath);

    return keys;
  }
}
