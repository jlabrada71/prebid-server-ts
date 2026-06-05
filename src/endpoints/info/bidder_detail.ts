import type { FastifyRequest, FastifyReply } from 'fastify';
import type { BidderInfos } from '../../config/bidder_info.js';

export function createBidderDetailEndpoint(bidderInfos: BidderInfos) {
  return async (
    req: FastifyRequest<{ Params: { bidderName: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { bidderName } = req.params;
    const info = bidderInfos[bidderName];
    if (!info) {
      await reply.code(404).send({ message: `bidder ${bidderName} not found` });
      return;
    }
    await reply.header('Content-Type', 'application/json').send(JSON.stringify(info));
  };
}
