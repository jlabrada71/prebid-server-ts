import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FastifyRequest, FastifyReply } from 'fastify';

function readPackageVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf-8')) as { version?: string };
    return pkg.version ?? 'not-set';
  } catch {
    return 'not-set';
  }
}

export function createVersionEndpoint(revision = 'not-set') {
  const version = readPackageVersion();
  const body = JSON.stringify({ version, revision });

  return async (_req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    await reply.header('Content-Type', 'application/json').send(body);
  };
}
