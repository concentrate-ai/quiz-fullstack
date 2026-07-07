import type { AppContext } from '../context';
import type { User } from '../db/types';

// Normalizes emails so lookups and uniqueness are case-insensitive.
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function findUserById(
  ctx: AppContext,
  id: string
): Promise<User | undefined> {
  return ctx.db
    .selectFrom('users')
    .selectAll()
    .where('id', '=', id)
    .executeTakeFirst();
}

export function findUserByEmail(
  ctx: AppContext,
  email: string
): Promise<User | undefined> {
  return ctx.db
    .selectFrom('users')
    .selectAll()
    .where('email', '=', normalizeEmail(email))
    .executeTakeFirst();
}

export function findUserByOAuth(
  ctx: AppContext,
  provider: string,
  subject: string
): Promise<User | undefined> {
  return ctx.db
    .selectFrom('users')
    .selectAll()
    .where('oauth_provider', '=', provider)
    .where('oauth_subject', '=', subject)
    .executeTakeFirst();
}
