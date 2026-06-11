import type { FastifyRequest, FastifyReply } from 'fastify';

// Minimal valid 1x1 PNG (base64-encoded)
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

interface EventQuery {
  t?: string; // event type: 'win' | 'view'
  b?: string; // bid ID
  a?: string; // account ID
  x?: string; // analytics: '1' = enabled, '0' = disabled
}

export function createEventEndpoint() {
  return async (
    req: FastifyRequest<{ Querystring: EventQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { t, b, a, x } = req.query;

    if (!t) {
      await reply.code(400).send({ message: 'missing required parameter: t' });
      return;
    }
    if (!b) {
      await reply.code(400).send({ message: 'missing required parameter: b' });
      return;
    }
    if (!a) {
      await reply.code(400).send({ message: 'missing required parameter: a' });
      return;
    }

    // Return 204 when analytics is disabled (?x=0) or not specified
    if (x !== '1') {
      await reply.code(204).send();
      return;
    }

    // Analytics enabled: return 1x1 PNG tracking pixel
    await reply.code(200).type('image/png').send(PNG_1X1);
  };
}
