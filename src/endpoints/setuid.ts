import '@fastify/cookie';
import type { FastifyRequest, FastifyReply } from 'fastify';
import type { Syncer } from '../usersync/index.js';

interface SetuidQuery {
  bidder?: string;
  uid?: string;
  f?: string;
}

function encodeCookieValue(uids: Record<string, { uid: string; expires: string }>): string {
  return Buffer.from(JSON.stringify({ tempUIDs: uids })).toString('base64');
}

function decodeCookieValue(raw: string): Record<string, { uid: string; expires: string }> {
  try {
    const decoded = Buffer.from(raw, 'base64').toString('utf-8');
    const parsed = JSON.parse(decoded) as { tempUIDs?: Record<string, { uid: string; expires: string }> };
    return parsed.tempUIDs ?? {};
  } catch {
    return {};
  }
}

export function createSetUIDEndpoint(
  cookieName: string,
  ttlDays: number,
  syncersByBidder: Map<string, Syncer>,
) {
  return async (
    req: FastifyRequest<{ Querystring: SetuidQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { bidder, uid, f } = req.query;

    if (!bidder) {
      await reply.code(400).send('bidder is required');
      return;
    }

    const syncer = syncersByBidder.get(bidder);
    if (!syncer) {
      await reply.code(400).send(`unknown bidder: ${bidder}`);
      return;
    }

    const rawCookie = req.cookies[cookieName] ?? '';
    const tempUIDs = decodeCookieValue(rawCookie);

    if (uid) {
      const expires = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000).toISOString();
      tempUIDs[syncer.key()] = { uid, expires };
    } else {
      delete tempUIDs[syncer.key()];
    }

    const cookieValue = encodeCookieValue(tempUIDs);
    const maxAge = ttlDays * 24 * 60 * 60;

    reply.setCookie(cookieName, cookieValue, {
      path: '/',
      maxAge,
      httpOnly: true,
      sameSite: 'none',
      secure: true,
    });

    if (f === 'b') {
      await reply.code(200).send();
    } else {
      await reply
        .code(200)
        .type('image/gif')
        .send(Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'));
    }
  };
}
