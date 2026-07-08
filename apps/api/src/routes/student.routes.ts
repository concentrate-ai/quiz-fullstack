import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { parse } from '../utils/validation';
import { idParamSchema } from '../schemas/common';
import { submitAssignmentSchema } from '../schemas/student.schema';
import {
  getAssignment,
  listClassAssignments,
  listEnrolledClasses,
  listGrades,
  submitAssignment,
} from '../services/student.service';

export async function studentRoutes(app: FastifyInstance): Promise<void> {
  const ctx: AppContext = { db: app.db, redis: app.redis };
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', app.authorize('student'));

  app.get('/classes', async (request) => ({
    classes: await listEnrolledClasses(ctx, request.user!.id),
  }));

  app.get('/classes/:id/assignments', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return {
      assignments: await listClassAssignments(ctx, request.user!.id, id),
    };
  });

  app.get('/assignments/:id', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return { assignment: await getAssignment(ctx, request.user!.id, id) };
  });

  app.post('/assignments/:id/submit', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(submitAssignmentSchema, request.body);
    const submission = await submitAssignment(ctx, request.user!.id, id, input);
    return reply.code(201).send({ submission });
  });

  app.get('/grades', async (request) => ({
    grades: await listGrades(ctx, request.user!.id),
  }));
}
