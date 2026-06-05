import type { FastifyRequest, FastifyReply } from 'fastify';
import type { BidderInfos } from '../../config/bidder_info.js';

export function createBiddersEndpoint(bidderInfos: BidderInfos) {
  const enabled = Object.keys(bidderInfos)
    .filter((name) => !bidderInfos[name]?.disabled)
    .sort();
  const body = JSON.stringify(enabled);

  return async (_req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    await reply.header('Content-Type', 'application/json').send(body);
  };
}
