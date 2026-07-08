import { sql } from 'kysely';
import type { AppContext } from '../context';
import { NotFoundError } from '../errors';
import { round2 } from './mappers';

export interface AverageGradesResult {
  scope: 'all' | 'class';
  classId: string | null;
  averageGrade: number | null;
  gradedSubmissions: number;
}

export interface StatsClass {
  id: string;
  name: string;
  description: string | null;
  teacherId: string;
  teacherName: string;
  studentCount: number;
  createdAt: string;
}

export interface StatsStudent {
  id: string;
  name: string;
  email: string;
}

const CACHE_TTL_SECONDS = 30;

// Read-through Redis cache for the (external, read-only) statistics API.
async function cached<T>(
  ctx: AppContext,
  key: string,
  producer: () => Promise<T>
): Promise<T> {
  const hit = await ctx.redis.get(key);
  if (hit !== null) {
    return JSON.parse(hit) as T;
  }
  const value = await producer();
  await ctx.redis.set(key, JSON.stringify(value), 'EX', CACHE_TTL_SECONDS);
  return value;
}

async function computeAverageGrades(
  ctx: AppContext,
  classId: string | null
): Promise<AverageGradesResult> {
  let query = ctx.db
    .selectFrom('submissions')
    .innerJoin('assignments', 'assignments.id', 'submissions.assignment_id')
    .select([
      sql<
        number | null
      >`avg(submissions.grade / assignments.points_possible * 100)`.as('avg'),
      sql<number>`count(submissions.id)`.as('graded_count'),
    ])
    .where('submissions.grade', 'is not', null);

  if (classId !== null) {
    query = query.where('assignments.class_id', '=', classId);
  }

  const row = await query.executeTakeFirst();
  const average = row?.avg ?? null;
  return {
    scope: classId === null ? 'all' : 'class',
    classId,
    averageGrade: average === null ? null : round2(average),
    gradedSubmissions: row ? Number(row.graded_count) : 0,
  };
}

export function averageGradesAll(
  ctx: AppContext
): Promise<AverageGradesResult> {
  return cached(ctx, 'stats:average-grades', () =>
    computeAverageGrades(ctx, null)
  );
}

export async function averageGradesForClass(
  ctx: AppContext,
  classId: string
): Promise<AverageGradesResult> {
  await assertClassExists(ctx, classId);
  return cached(ctx, `stats:average-grades:${classId}`, () =>
    computeAverageGrades(ctx, classId)
  );
}

export function teacherNames(ctx: AppContext): Promise<string[]> {
  return cached(ctx, 'stats:teacher-names', () => namesForRole(ctx, 'teacher'));
}

export function studentNames(ctx: AppContext): Promise<string[]> {
  return cached(ctx, 'stats:student-names', () => namesForRole(ctx, 'student'));
}

async function namesForRole(
  ctx: AppContext,
  role: 'teacher' | 'student'
): Promise<string[]> {
  const rows = await ctx.db
    .selectFrom('users')
    .select('name')
    .where('role', '=', role)
    .orderBy('name', 'asc')
    .execute();
  return rows.map((r) => r.name);
}

export function listClasses(ctx: AppContext): Promise<StatsClass[]> {
  return cached(ctx, 'stats:classes', async () => {
    const rows = await ctx.db
      .selectFrom('classes')
      .innerJoin('users', 'users.id', 'classes.teacher_id')
      .leftJoin('enrollments', 'enrollments.class_id', 'classes.id')
      .select([
        'classes.id as id',
        'classes.name as name',
        'classes.description as description',
        'classes.teacher_id as teacher_id',
        'users.name as teacher_name',
        'classes.created_at as created_at',
        sql<number>`count(enrollments.id)`.as('student_count'),
      ])
      .groupBy(['classes.id', 'users.name'])
      .orderBy('classes.name', 'asc')
      .execute();

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      teacherId: r.teacher_id,
      teacherName: r.teacher_name,
      studentCount: Number(r.student_count),
      createdAt: r.created_at.toISOString(),
    }));
  });
}

export async function listClassStudents(
  ctx: AppContext,
  classId: string
): Promise<StatsStudent[]> {
  await assertClassExists(ctx, classId);
  return cached(ctx, `stats:classes:${classId}:students`, async () => {
    const rows = await ctx.db
      .selectFrom('enrollments')
      .innerJoin('users', 'users.id', 'enrollments.student_id')
      .select(['users.id as id', 'users.name as name', 'users.email as email'])
      .where('enrollments.class_id', '=', classId)
      .orderBy('users.name', 'asc')
      .execute();
    return rows;
  });
}

async function assertClassExists(
  ctx: AppContext,
  classId: string
): Promise<void> {
  const found = await ctx.db
    .selectFrom('classes')
    .select('id')
    .where('id', '=', classId)
    .executeTakeFirst();
  if (!found) {
    throw new NotFoundError('Class not found');
  }
}
