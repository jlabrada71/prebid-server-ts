import type { BidderInfos } from '../config/bidder_info.js';

export const SyncType = {
  Iframe: 'iframe',
  Redirect: 'redirect',
} as const;
export type SyncType = (typeof SyncType)[keyof typeof SyncType];

export interface Sync {
  url: string;
  type: SyncType;
}

export interface Syncer {
  key(): string;
  defaultSyncType(): SyncType;
  supportsType(types: SyncType[]): boolean;
  getSync(types: SyncType[], macros: Record<string, string>): Sync | null;
}

interface UIDEntry {
  uid: string;
  expires: Date;
}

export class Cookie {
  private readonly uids: Map<string, UIDEntry> = new Map();

  setUID(bidder: string, uid: string, expires: Date): void {
    this.uids.set(bidder, { uid, expires });
  }

  getUID(bidder: string): UIDEntry | undefined {
    return this.uids.get(bidder);
  }

  hasAnyLiveSyncs(): boolean {
    const now = Date.now();
    for (const entry of this.uids.values()) {
      if (entry.expires.getTime() > now) return true;
    }
    return false;
  }

  getAllUIDs(): Map<string, UIDEntry> {
    return new Map(this.uids);
  }
}

class StandardSyncer implements Syncer {
  constructor(
    private readonly _key: string,
    private readonly _defaultType: SyncType,
    private readonly iframeUrl: string | null,
    private readonly redirectUrl: string | null,
    private readonly userMacro: string,
  ) {}

  key(): string { return this._key; }
  defaultSyncType(): SyncType { return this._defaultType; }

  supportsType(types: SyncType[]): boolean {
    return types.some((t) =>
      t === SyncType.Iframe ? this.iframeUrl !== null : this.redirectUrl !== null
    );
  }

  getSync(types: SyncType[], macros: Record<string, string>): Sync | null {
    for (const type of types) {
      const template = type === SyncType.Iframe ? this.iframeUrl : this.redirectUrl;
      if (template === null) continue;
      return { url: this.applyMacros(template, macros), type };
    }
    return null;
  }

  private applyMacros(template: string, macros: Record<string, string>): string {
    let result = template;
    for (const [key, value] of Object.entries(macros)) {
      result = result.replaceAll(`{{.${key}}}`, value);
      if (this.userMacro) result = result.replaceAll(this.userMacro, value);
    }
    return result;
  }
}

export function buildSyncers(bidderInfos: BidderInfos): Map<string, Syncer> {
  const syncers = new Map<string, Syncer>();
  for (const [bidder, info] of Object.entries(bidderInfos)) {
    const us = info.userSync;
    if (!us?.key) continue;
    const defaultType = us.supports?.includes('iframe') ? SyncType.Iframe : SyncType.Redirect;
    syncers.set(bidder, new StandardSyncer(
      us.key,
      defaultType,
      us.iframe?.url ?? null,
      us.redirect?.url ?? null,
      us.redirect?.userMacro ?? us.iframe?.userMacro ?? '',
    ));
  }
  return syncers;
}
