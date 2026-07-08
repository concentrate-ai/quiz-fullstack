import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { ForbiddenError } from '../errors';
import { parse } from '../utils/validation';
import { idParamSchema } from '../schemas/common';
import {
  listUsersQuerySchema,
  statusBodySchema,
  teacherGroupCreateSchema,
  teacherGroupUpdateSchema,
  userCreateSchema,
  userUpdateSchema,
} from '../schemas/admin.schema';
import {
  createTeacherGroup,
  createUser,
  deleteTeacherGroup,
  deleteUser,
  getTeacherGroup,
  getUser,
  listTeacherGroups,
  listUsers,
  setUserStatus,
  updateTeacherGroup,
  updateUser,
} from '../services/admin.service';

export async function adminRoutes(app: FastifyInstance): Promise<void> {
  const ctx: AppContext = { db: app.db, redis: app.redis };
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', app.authorize('admin'));

  // ── Teacher groups ──
  app.get('/teacher-groups', async () => ({
    groups: await listTeacherGroups(ctx),
  }));

  app.post('/teacher-groups', async (request, reply) => {
    const input = parse(teacherGroupCreateSchema, request.body);
    const group = await createTeacherGroup(ctx, input);
    return reply.code(201).send({ group });
  });

  app.get('/teacher-groups/:id', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return { group: await getTeacherGroup(ctx, id) };
  });

  app.patch('/teacher-groups/:id', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(teacherGroupUpdateSchema, request.body);
    return { group: await updateTeacherGroup(ctx, id, input) };
  });

  app.delete('/teacher-groups/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    await deleteTeacherGroup(ctx, id);
    return reply.code(204).send();
  });

  // ── Users ──
  app.get('/users', async (request) => {
    const filter = parse(listUsersQuerySchema, request.query);
    return { users: await listUsers(ctx, filter) };
  });

  app.post('/users', async (request, reply) => {
    const input = parse(userCreateSchema, request.body);
    const user = await createUser(ctx, input);
    return reply.code(201).send({ user });
  });

  app.get('/users/:id', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return { user: await getUser(ctx, id) };
  });

  app.patch('/users/:id', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(userUpdateSchema, request.body);
    return { user: await updateUser(ctx, id, input) };
  });

  app.delete('/users/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    if (id === request.user!.id) {
      throw new ForbiddenError('You cannot delete your own account');
    }
    await deleteUser(ctx, id);
    return reply.code(204).send();
  });

  app.post('/users/:id/status', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    if (id === request.user!.id) {
      throw new ForbiddenError('You cannot change your own account status');
    }
    const { status } = parse(statusBodySchema, request.body);
    return { user: await setUserStatus(ctx, id, status) };
  });
}
