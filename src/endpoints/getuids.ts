import '@fastify/cookie';
import type { FastifyRequest, FastifyReply } from 'fastify';

export function createGetUIDsEndpoint(cookieName: string) {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const rawCookie = (req.cookies as Record<string, string | undefined>)[cookieName];
    const buyerUIDs: Record<string, string> = {};

    if (rawCookie) {
      try {
        const decoded = Buffer.from(rawCookie, 'base64').toString('utf-8');
        const parsed = JSON.parse(decoded) as { tempUIDs?: Record<string, { uid: string }> };
        for (const [bidder, entry] of Object.entries(parsed.tempUIDs ?? {})) {
          buyerUIDs[bidder] = entry.uid;
        }
      } catch {
        // malformed cookie — return empty
      }
    }

    await reply.header('Content-Type', 'application/json').send(JSON.stringify({ buyeruids: buyerUIDs }));
  };
}
