import { ConfigurationSchema, type Configuration } from './config.js';
export type { Configuration } from './config.js';
export { loadBidderInfos } from './bidder_info.js';
export type { BidderInfo, BidderInfos } from './bidder_info.js';

export function loadConfig(overrides: Record<string, unknown> = {}): Configuration {
  const result = ConfigurationSchema.safeParse(overrides);
  if (!result.success) {
    throw new Error(`Invalid configuration: ${result.error.message}`);
  }
  return result.data;
}
