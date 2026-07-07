import type { FastifyReply } from 'fastify';
import type { DB } from '../db';
import type { RedisClient } from '../redis';
import type { UserRole } from '../db/types';
import type { PublicUser } from '../services/mappers';

declare module 'fastify' {
  interface FastifyRequest {
    /** Populated by the `authenticate` guard; null on public routes. */
    user: PublicUser | null;
  }

  interface FastifyInstance {
    db: DB;
    redis: RedisClient;
    /** Verifies the access token and loads the current (active) user. */
    authenticate: (
      request: FastifyRequest,
      reply: FastifyReply
    ) => Promise<void>;
    /** Guard factory: restricts a route to the given roles. */
    authorize: (
      ...roles: UserRole[]
    ) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}
