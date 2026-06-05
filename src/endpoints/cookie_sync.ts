import '@fastify/cookie';
import type { FastifyRequest, FastifyReply } from 'fastify';
import type { Syncer } from '../usersync/index.js';
import { SyncType } from '../usersync/index.js';

interface CookieSyncRequest {
  bidders?: string[];
  gdpr?: number;
  gdpr_consent?: string;
  us_privacy?: string;
  limit?: number;
}

interface SyncStatus {
  bidder: string;
  no_cookie: boolean;
  usersync: { url: string; type: string } | null;
}

interface CookieSyncResponse {
  status: string;
  bidder_status: SyncStatus[];
}

function decodeTempUIDs(raw: string): Record<string, { uid: string }> {
  try {
    const decoded = Buffer.from(raw, 'base64').toString('utf-8');
    const parsed = JSON.parse(decoded) as { tempUIDs?: Record<string, { uid: string }> };
    return parsed.tempUIDs ?? {};
  } catch {
    return {};
  }
}

export function createCookieSyncEndpoint(
  cookieName: string,
  syncersByBidder: Map<string, Syncer>,
  externalURL: string,
) {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const body = (req.body as CookieSyncRequest) ?? {};

    const rawCookie = req.cookies[cookieName] ?? '';
    const existingUIDs = decodeTempUIDs(rawCookie);

    const requestedBidders = body.bidders ?? [...syncersByBidder.keys()];
    const limit = body.limit ?? 0;

    const bidderStatuses: SyncStatus[] = [];
    let noCookieCount = 0;

    for (const bidder of requestedBidders) {
      const syncer = syncersByBidder.get(bidder);
      if (!syncer) continue;

      const hasUID = syncer.key() in existingUIDs;
      if (!hasUID) noCookieCount++;

      const sync = hasUID
        ? null
        : syncer.getSync(
            [SyncType.Redirect, SyncType.Iframe],
            { RedirectURL: `${externalURL}/setuid?bidder=${bidder}&uid=` },
          );

      bidderStatuses.push({
        bidder,
        no_cookie: !hasUID,
        usersync: sync ? { url: sync.url, type: sync.type } : null,
      });

      if (limit > 0 && noCookieCount >= limit) break;
    }

    const response: CookieSyncResponse = { status: 'ok', bidder_status: bidderStatuses };
    await reply.header('Content-Type', 'application/json').send(JSON.stringify(response));
  };
}
