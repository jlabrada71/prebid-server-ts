import type { FastifyRequest, FastifyReply } from 'fastify';

interface VtrackQuery {
  a?: string; // required account ID
}

export function createVtrackEndpoint() {
  return async (
    req: FastifyRequest<{ Querystring: VtrackQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { a: accountId } = req.query;
    if (!accountId) {
      await reply.code(400).send({ message: 'account id (a) is required query parameter' });
      return;
    }

    // Phase 5 stub: no live prebid-cache integration.
    // Returns empty responses array — matches Go vtrack shape when cache is empty.
    const response = { responses: [] as Array<{ uuid: string }> };
    await reply.header('Content-Type', 'application/json').send(JSON.stringify(response));
  };
}
