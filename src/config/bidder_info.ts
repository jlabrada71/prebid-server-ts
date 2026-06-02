import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

const PlatformInfoSchema = z.object({
  mediaTypes: z.array(z.string()).default([]),
});

const CapabilitiesInfoSchema = z.object({
  app: PlatformInfoSchema.optional(),
  site: PlatformInfoSchema.optional(),
  dooh: PlatformInfoSchema.optional(),
});

const MaintainerInfoSchema = z.object({
  email: z.string().default(''),
});

const SyncerEndpointSchema = z.object({
  url: z.string().optional(),
  userMacro: z.string().optional(),
});

const SyncerSchema = z.object({
  key: z.string().optional(),
  supports: z.array(z.string()).default([]),
  iframe: SyncerEndpointSchema.optional(),
  redirect: SyncerEndpointSchema.optional(),
}).passthrough();

const BidderInfoSchema = z.object({
  aliasOf: z.string().optional(),
  whiteLabelOnly: z.boolean().default(false),
  disabled: z.boolean().default(false),
  endpoint: z.string().default(''),
  extraAdapterInfo: z.string().default(''),
  maintainer: MaintainerInfoSchema.optional(),
  capabilities: CapabilitiesInfoSchema.optional(),
  modifyingVastXmlAllowed: z.boolean().default(false),
  gvlVendorID: z.number().int().default(0),
  geoscope: z.array(z.string()).default([]),
  userSync: SyncerSchema.optional(),
  endpointCompression: z.string().optional(),
}).passthrough();

export type BidderInfo = z.infer<typeof BidderInfoSchema>;
export type BidderInfos = Record<string, BidderInfo>;

export function loadBidderInfos(dir: string): BidderInfos {
  const infos: BidderInfos = {};
  const files = readdirSync(dir).filter((f) => f.endsWith('.yaml'));
  for (const file of files) {
    const name = file.replace(/\.yaml$/, '');
    const raw = readFileSync(join(dir, file), 'utf-8');
    const parsed = parseYaml(raw) as unknown;
    const result = BidderInfoSchema.safeParse(parsed);
    if (result.success) {
      infos[name] = result.data;
    }
  }
  return infos;
}
