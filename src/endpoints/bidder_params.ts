import type { FastifyRequest, FastifyReply } from 'fastify';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function createBiddersParamsEndpoint(schemaDir: string) {
  const files = await readdir(schemaDir);
  const data: Record<string, unknown> = {};
  for (const f of files.filter((f) => f.endsWith('.json'))) {
    const bidder = f.replace(/\.json$/, '');
    data[bidder] = JSON.parse(await readFile(join(schemaDir, f), 'utf-8')) as unknown;
  }
  const cached = JSON.stringify(data);

  return async (_req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    await reply.header('Content-Type', 'application/json').send(cached);
  };
}
