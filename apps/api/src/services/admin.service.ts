import type { AppContext } from '../context';
import type { TeacherGroup, UserStatus } from '../db/types';
import { ConflictError, ForbiddenError, NotFoundError } from '../errors';
import { hashPassword } from '../auth/password';
import { revokeAllSessions } from '../auth/session';
import { toPublicUser, type PublicUser } from './mappers';
import { findUserByEmail, findUserById, normalizeEmail } from './users.repo';
import type {
  ListUsersFilter,
  TeacherGroupCreateInput,
  TeacherGroupUpdateInput,
  UserCreateInput,
  UserUpdateInput,
} from '../schemas/admin.schema';

// ─────────────────────────── Teacher groups ───────────────────────────

export async function createTeacherGroup(
  ctx: AppContext,
  input: TeacherGroupCreateInput
): Promise<TeacherGroup> {
  const clash = await ctx.db
    .selectFrom('teacher_groups')
    .select('id')
    .where('name', '=', input.name)
    .executeTakeFirst();
  if (clash) {
    throw new ConflictError('A teacher group with that name already exists');
  }
  return ctx.db
    .insertInto('teacher_groups')
    .values({ name: input.name, description: input.description ?? null })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function listTeacherGroups(ctx: AppContext): Promise<TeacherGroup[]> {
  return ctx.db
    .selectFrom('teacher_groups')
    .selectAll()
    .orderBy('name', 'asc')
    .execute();
}

export async function getTeacherGroup(
  ctx: AppContext,
  id: string
): Promise<TeacherGroup> {
  const group = await ctx.db
    .selectFrom('teacher_groups')
    .selectAll()
    .where('id', '=', id)
    .executeTakeFirst();
  if (!group) {
    throw new NotFoundError('Teacher group not found');
  }
  return group;
}

export async function updateTeacherGroup(
  ctx: AppContext,
  id: string,
  input: TeacherGroupUpdateInput
): Promise<TeacherGroup> {
  await getTeacherGroup(ctx, id);

  if (input.name) {
    const clash = await ctx.db
      .selectFrom('teacher_groups')
      .select('id')
      .where('name', '=', input.name)
      .where('id', '!=', id)
      .executeTakeFirst();
    if (clash) {
      throw new ConflictError('A teacher group with that name already exists');
    }
  }

  return ctx.db
    .updateTable('teacher_groups')
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      updated_at: new Date(),
    })
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function deleteTeacherGroup(
  ctx: AppContext,
  id: string
): Promise<void> {
  const result = await ctx.db
    .deleteFrom('teacher_groups')
    .where('id', '=', id)
    .executeTakeFirst();
  if (Number(result.numDeletedRows) === 0) {
    throw new NotFoundError('Teacher group not found');
  }
}

// ────────────────────────────── Users ──────────────────────────────

export async function createUser(
  ctx: AppContext,
  input: UserCreateInput
): Promise<PublicUser> {
  const existing = await findUserByEmail(ctx, input.email);
  if (existing) {
    throw new ConflictError('A user with that email already exists');
  }
  if (input.teacherGroupId) {
    await getTeacherGroup(ctx, input.teacherGroupId);
  }

  const passwordHash = input.password
    ? await hashPassword(input.password)
    : null;

  const user = await ctx.db
    .insertInto('users')
    .values({
      email: normalizeEmail(input.email),
      name: input.name,
      role: input.role,
      status: input.status ?? 'active',
      password_hash: passwordHash,
      teacher_group_id:
        input.role === 'teacher' ? (input.teacherGroupId ?? null) : null,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return toPublicUser(user);
}

export async function listUsers(
  ctx: AppContext,
  filter: ListUsersFilter
): Promise<PublicUser[]> {
  let query = ctx.db.selectFrom('users').selectAll();
  if (filter.role) {
    query = query.where('role', '=', filter.role);
  }
  if (filter.status) {
    query = query.where('status', '=', filter.status);
  }
  const rows = await query.orderBy('created_at', 'desc').execute();
  return rows.map(toPublicUser);
}

export async function getUser(
  ctx: AppContext,
  id: string
): Promise<PublicUser> {
  const user = await findUserById(ctx, id);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  return toPublicUser(user);
}

export async function updateUser(
  ctx: AppContext,
  id: string,
  input: UserUpdateInput
): Promise<PublicUser> {
  const user = await findUserById(ctx, id);
  if (!user) {
    throw new NotFoundError('User not found');
  }

  if (input.email && normalizeEmail(input.email) !== user.email) {
    const clash = await findUserByEmail(ctx, input.email);
    if (clash) {
      throw new ConflictError('A user with that email already exists');
    }
  }
  if (input.teacherGroupId) {
    await getTeacherGroup(ctx, input.teacherGroupId);
  }

  const updated = await ctx.db
    .updateTable('users')
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.email !== undefined
        ? { email: normalizeEmail(input.email) }
        : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.teacherGroupId !== undefined
        ? { teacher_group_id: input.teacherGroupId }
        : {}),
      ...(input.password !== undefined
        ? { password_hash: await hashPassword(input.password) }
        : {}),
      updated_at: new Date(),
    })
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirstOrThrow();

  return toPublicUser(updated);
}

export async function deleteUser(ctx: AppContext, id: string): Promise<void> {
  const result = await ctx.db
    .deleteFrom('users')
    .where('id', '=', id)
    .executeTakeFirst();
  if (Number(result.numDeletedRows) === 0) {
    throw new NotFoundError('User not found');
  }
}

// Suspend or reinstate a teacher or student. Admins cannot be suspended.
export async function setUserStatus(
  ctx: AppContext,
  id: string,
  status: UserStatus
): Promise<PublicUser> {
  const user = await findUserById(ctx, id);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  if (user.role === 'admin') {
    throw new ForbiddenError('Administrator accounts cannot be suspended');
  }

  const updated = await ctx.db
    .updateTable('users')
    .set({ status, updated_at: new Date() })
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirstOrThrow();

  if (status === 'suspended') {
    await revokeAllSessions(ctx.redis, id);
  }

  return toPublicUser(updated);
}
