import type { FastifyRequest, FastifyReply } from 'fastify';

export function createStatusEndpoint(statusResponse: string) {
  return async (_req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!statusResponse) {
      await reply.code(204).send();
    } else {
      await reply.send(statusResponse);
    }
  };
}
