import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { parse } from '../utils/validation';
import { idParamSchema } from '../schemas/common';
import {
  assignmentCreateSchema,
  assignmentUpdateSchema,
  classCreateSchema,
  classUpdateSchema,
  enrollStudentSchema,
  gradeSubmissionSchema,
} from '../schemas/teacher.schema';
import {
  createAssignment,
  createClass,
  deleteAssignment,
  deleteClass,
  enrollStudent,
  getOwnedAssignment,
  getOwnedClass,
  gradeSubmission,
  listAssignments,
  listClasses,
  listClassStudents,
  listSubmissions,
  removeStudent,
  updateAssignment,
  updateClass,
} from '../services/teacher.service';

const classStudentParams = z.object({
  id: z.string().uuid(),
  studentId: z.string().uuid(),
});

export async function teacherRoutes(app: FastifyInstance): Promise<void> {
  const ctx: AppContext = { db: app.db, redis: app.redis };
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', app.authorize('teacher'));

  // ── Classes ──
  app.get('/classes', async (request) => ({
    classes: await listClasses(ctx, request.user!.id),
  }));

  app.post('/classes', async (request, reply) => {
    const input = parse(classCreateSchema, request.body);
    const created = await createClass(ctx, request.user!.id, input);
    return reply.code(201).send({ class: created });
  });

  app.get('/classes/:id', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return { class: await getOwnedClass(ctx, request.user!.id, id) };
  });

  app.patch('/classes/:id', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(classUpdateSchema, request.body);
    return { class: await updateClass(ctx, request.user!.id, id, input) };
  });

  app.delete('/classes/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    await deleteClass(ctx, request.user!.id, id);
    return reply.code(204).send();
  });

  // ── Enrollment ──
  app.get('/classes/:id/students', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return { students: await listClassStudents(ctx, request.user!.id, id) };
  });

  app.post('/classes/:id/students', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(enrollStudentSchema, request.body);
    const student = await enrollStudent(ctx, request.user!.id, id, input);
    return reply.code(201).send({ student });
  });

  app.delete('/classes/:id/students/:studentId', async (request, reply) => {
    const { id, studentId } = parse(classStudentParams, request.params);
    await removeStudent(ctx, request.user!.id, id, studentId);
    return reply.code(204).send();
  });

  // ── Assignments ──
  app.get('/classes/:id/assignments', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return { assignments: await listAssignments(ctx, request.user!.id, id) };
  });

  app.post('/classes/:id/assignments', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(assignmentCreateSchema, request.body);
    const assignment = await createAssignment(ctx, request.user!.id, id, input);
    return reply.code(201).send({ assignment });
  });

  app.get('/assignments/:id', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return { assignment: await getOwnedAssignment(ctx, request.user!.id, id) };
  });

  app.patch('/assignments/:id', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(assignmentUpdateSchema, request.body);
    return {
      assignment: await updateAssignment(ctx, request.user!.id, id, input),
    };
  });

  app.delete('/assignments/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    await deleteAssignment(ctx, request.user!.id, id);
    return reply.code(204).send();
  });

  // ── Grading ──
  app.get('/assignments/:id/submissions', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    return { submissions: await listSubmissions(ctx, request.user!.id, id) };
  });

  app.post('/submissions/:id/grade', async (request) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(gradeSubmissionSchema, request.body);
    return {
      submission: await gradeSubmission(ctx, request.user!.id, id, input),
    };
  });
}
