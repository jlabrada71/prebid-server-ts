import { z } from 'zod';

export const ExtRequestPrebidSchema = z.object({
  storedrequest: z.object({ id: z.string() }).optional(),
  targeting: z.object({
    pricegranularity: z.union([z.string(), z.object({}).passthrough()]).optional(),
    includewinners: z.boolean().optional(),
    includebidderkeys: z.boolean().optional(),
    includeformat: z.boolean().optional(),
  }).optional(),
  cache: z.object({
    bids: z.object({}).passthrough().optional(),
    vastxml: z.object({}).passthrough().optional(),
  }).optional(),
  auctiontimestamp: z.number().optional(),
  debug: z.boolean().optional(),
  bidderparams: z.record(z.unknown()).optional(),
  schains: z.array(z.object({}).passthrough()).optional(),
  multibid: z.array(z.object({
    bidder: z.string().optional(),
    bidders: z.array(z.string()).optional(),
    maxbids: z.number().int(),
    targetbiddercodeprefix: z.string().optional(),
  })).optional(),
  amp: z.object({ is_amp: z.number().optional() }).optional(),
}).passthrough();

export const ExtRequestSchema = z.object({
  prebid: ExtRequestPrebidSchema.optional(),
}).passthrough();

export const ExtImpPrebidSchema = z.object({
  storedrequest: z.object({ id: z.string() }).optional(),
  options: z.object({
    echovideoattrs: z.boolean().optional(),
  }).optional(),
  bidder: z.record(z.unknown()).optional(),
  passthrough: z.record(z.unknown()).optional(),
}).passthrough();

export const ExtImpSchema = z.object({
  prebid: ExtImpPrebidSchema.optional(),
}).passthrough();

export type ExtRequest = z.infer<typeof ExtRequestSchema>;
export type ExtImp = z.infer<typeof ExtImpSchema>;
