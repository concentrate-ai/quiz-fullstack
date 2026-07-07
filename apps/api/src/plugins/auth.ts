import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AppContext } from '../context';
import type { UserRole } from '../db/types';
import { verifyAccessToken } from '../auth/jwt';
import { ACCESS_COOKIE } from '../auth/cookies';
import { ForbiddenError, UnauthorizedError } from '../errors';
import { findUserById } from '../services/users.repo';
import { toPublicUser } from '../services/mappers';

function extractToken(request: FastifyRequest): string | null {
  const header = request.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice('Bearer '.length);
  }
  return request.cookies?.[ACCESS_COOKIE] ?? null;
}

export function setupAuth(app: FastifyInstance, ctx: AppContext): void {
  app.decorateRequest('user', null);

  app.decorate('authenticate', async function (request): Promise<void> {
    const token = extractToken(request);
    if (!token) {
      throw new UnauthorizedError();
    }
    const claims = verifyAccessToken(token);
    const user = await findUserById(ctx, claims.sub);
    if (!user) {
      throw new UnauthorizedError('User no longer exists');
    }
    if (user.status === 'suspended') {
      throw new ForbiddenError('This account has been suspended');
    }
    request.user = toPublicUser(user);
  });

  app.decorate('authorize', function (...roles: UserRole[]) {
    return async function (request): Promise<void> {
      if (!roles.includes(request.user!.role)) {
        throw new ForbiddenError(
          'You do not have permission to perform this action'
        );
      }
    };
  });
}
