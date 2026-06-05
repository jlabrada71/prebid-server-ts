import type { FastifyInstance } from 'fastify';
import type { Configuration } from '../config/config.js';

export async function listen(cfg: Configuration, app: FastifyInstance): Promise<void> {
  await app.listen({ port: cfg.port, host: cfg.host || '0.0.0.0' });
}

export async function shutdown(app: FastifyInstance): Promise<void> {
  await app.close();
}
