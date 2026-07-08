import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { parse } from '../utils/validation';
import { idParamSchema } from '../schemas/common';
import {
  averageGradesAll,
  averageGradesForClass,
  listClasses,
  listClassStudents,
  studentNames,
  teacherNames,
} from '../services/stats.service';

// School Statistics API (`/api/v0/stats`).
export async function statsRoutes(app: FastifyInstance): Promise<void> {
  const ctx: AppContext = { db: app.db, redis: app.redis };
  app.addHook('preHandler', app.authenticate);

  app.get('/average-grades', async () => averageGradesAll(ctx));

  app.get('/average-grades/:id', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return averageGradesForClass(ctx, id);
  });

  app.get('/teacher-names', async () => ({
    teachers: await teacherNames(ctx),
  }));

  app.get('/student-names', async () => ({
    students: await studentNames(ctx),
  }));

  app.get('/classes', async () => ({ classes: await listClasses(ctx) }));

  app.get('/classes/:id', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return { students: await listClassStudents(ctx, id) };
  });
}
