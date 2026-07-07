import type { FastifyReply } from 'fastify';
import { env } from '../config/env';

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';

function baseOptions() {
  return {
    httpOnly: true,
    secure: env().COOKIE_SECURE,
    sameSite: 'lax' as const,
    path: '/',
  };
}

export function setAuthCookies(
  reply: FastifyReply,
  accessToken: string,
  refreshToken: string
): void {
  reply.setCookie(ACCESS_COOKIE, accessToken, {
    ...baseOptions(),
    maxAge: env().JWT_ACCESS_TTL,
  });
  reply.setCookie(REFRESH_COOKIE, refreshToken, {
    ...baseOptions(),
    maxAge: env().JWT_REFRESH_TTL,
  });
}

export function clearAuthCookies(reply: FastifyReply): void {
  reply.clearCookie(ACCESS_COOKIE, baseOptions());
  reply.clearCookie(REFRESH_COOKIE, baseOptions());
}
