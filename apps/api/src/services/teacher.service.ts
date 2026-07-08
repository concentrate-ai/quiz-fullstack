import type { AppContext } from '../context';
import type { Assignment, Class, Submission } from '../db/types';
import { BadRequestError, ConflictError, NotFoundError } from '../errors';
import { toPublicUser, type PublicUser } from './mappers';
import { findUserByEmail } from './users.repo';
import type {
  AssignmentCreateInput,
  AssignmentUpdateInput,
  ClassCreateInput,
  ClassUpdateInput,
  EnrollStudentInput,
  GradeSubmissionInput,
} from '../schemas/teacher.schema';

export interface SubmissionWithStudent extends Submission {
  student: PublicUser;
}

// ────────────────────────────── Classes ──────────────────────────────

export function createClass(
  ctx: AppContext,
  teacherId: string,
  input: ClassCreateInput
): Promise<Class> {
  return ctx.db
    .insertInto('classes')
    .values({
      name: input.name,
      description: input.description ?? null,
      teacher_id: teacherId,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function listClasses(
  ctx: AppContext,
  teacherId: string
): Promise<Class[]> {
  return ctx.db
    .selectFrom('classes')
    .selectAll()
    .where('teacher_id', '=', teacherId)
    .orderBy('created_at', 'desc')
    .execute();
}

// Loads a class owned by this teacher, or throws 404 if not found/owned.
export async function getOwnedClass(
  ctx: AppContext,
  teacherId: string,
  classId: string
): Promise<Class> {
  const found = await ctx.db
    .selectFrom('classes')
    .selectAll()
    .where('id', '=', classId)
    .where('teacher_id', '=', teacherId)
    .executeTakeFirst();
  if (!found) {
    throw new NotFoundError('Class not found');
  }
  return found;
}

export async function updateClass(
  ctx: AppContext,
  teacherId: string,
  classId: string,
  input: ClassUpdateInput
): Promise<Class> {
  await getOwnedClass(ctx, teacherId, classId);
  return ctx.db
    .updateTable('classes')
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      updated_at: new Date(),
    })
    .where('id', '=', classId)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function deleteClass(
  ctx: AppContext,
  teacherId: string,
  classId: string
): Promise<void> {
  await getOwnedClass(ctx, teacherId, classId);
  await ctx.db.deleteFrom('classes').where('id', '=', classId).execute();
}

// ──────────────────────────── Enrollment ────────────────────────────

export async function listClassStudents(
  ctx: AppContext,
  teacherId: string,
  classId: string
): Promise<PublicUser[]> {
  await getOwnedClass(ctx, teacherId, classId);
  const rows = await ctx.db
    .selectFrom('enrollments')
    .innerJoin('users', 'users.id', 'enrollments.student_id')
    .selectAll('users')
    .where('enrollments.class_id', '=', classId)
    .orderBy('users.name', 'asc')
    .execute();
  return rows.map(toPublicUser);
}

export async function enrollStudent(
  ctx: AppContext,
  teacherId: string,
  classId: string,
  input: EnrollStudentInput
): Promise<PublicUser> {
  await getOwnedClass(ctx, teacherId, classId);

  const student = input.studentId
    ? await ctx.db
        .selectFrom('users')
        .selectAll()
        .where('id', '=', input.studentId)
        .executeTakeFirst()
    : await findUserByEmail(ctx, input.email as string);

  if (!student || student.role !== 'student') {
    throw new NotFoundError('Student not found');
  }

  const already = await ctx.db
    .selectFrom('enrollments')
    .select('id')
    .where('class_id', '=', classId)
    .where('student_id', '=', student.id)
    .executeTakeFirst();
  if (already) {
    throw new ConflictError('Student is already enrolled in this class');
  }

  await ctx.db
    .insertInto('enrollments')
    .values({ class_id: classId, student_id: student.id })
    .execute();

  return toPublicUser(student);
}

export async function removeStudent(
  ctx: AppContext,
  teacherId: string,
  classId: string,
  studentId: string
): Promise<void> {
  await getOwnedClass(ctx, teacherId, classId);
  const result = await ctx.db
    .deleteFrom('enrollments')
    .where('class_id', '=', classId)
    .where('student_id', '=', studentId)
    .executeTakeFirst();
  if (Number(result.numDeletedRows) === 0) {
    throw new NotFoundError('Student is not enrolled in this class');
  }
}

// ──────────────────────────── Assignments ────────────────────────────

export async function createAssignment(
  ctx: AppContext,
  teacherId: string,
  classId: string,
  input: AssignmentCreateInput
): Promise<Assignment> {
  await getOwnedClass(ctx, teacherId, classId);
  return ctx.db
    .insertInto('assignments')
    .values({
      class_id: classId,
      title: input.title,
      description: input.description ?? null,
      due_at: input.dueAt ?? null,
      points_possible: input.pointsPossible ?? 100,
      published: input.published ?? false,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function listAssignments(
  ctx: AppContext,
  teacherId: string,
  classId: string
): Promise<Assignment[]> {
  await getOwnedClass(ctx, teacherId, classId);
  return ctx.db
    .selectFrom('assignments')
    .selectAll()
    .where('class_id', '=', classId)
    .orderBy('created_at', 'desc')
    .execute();
}

// Loads an assignment together with the class, enforcing teacher ownership.
export async function getOwnedAssignment(
  ctx: AppContext,
  teacherId: string,
  assignmentId: string
): Promise<Assignment> {
  const row = await ctx.db
    .selectFrom('assignments')
    .innerJoin('classes', 'classes.id', 'assignments.class_id')
    .selectAll('assignments')
    .where('assignments.id', '=', assignmentId)
    .where('classes.teacher_id', '=', teacherId)
    .executeTakeFirst();
  if (!row) {
    throw new NotFoundError('Assignment not found');
  }
  return row;
}

export async function updateAssignment(
  ctx: AppContext,
  teacherId: string,
  assignmentId: string,
  input: AssignmentUpdateInput
): Promise<Assignment> {
  await getOwnedAssignment(ctx, teacherId, assignmentId);
  return ctx.db
    .updateTable('assignments')
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.dueAt !== undefined ? { due_at: input.dueAt } : {}),
      ...(input.pointsPossible !== undefined
        ? { points_possible: input.pointsPossible }
        : {}),
      ...(input.published !== undefined ? { published: input.published } : {}),
      updated_at: new Date(),
    })
    .where('id', '=', assignmentId)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function deleteAssignment(
  ctx: AppContext,
  teacherId: string,
  assignmentId: string
): Promise<void> {
  await getOwnedAssignment(ctx, teacherId, assignmentId);
  await ctx.db
    .deleteFrom('assignments')
    .where('id', '=', assignmentId)
    .execute();
}

// ────────────────────────────── Grading ──────────────────────────────

export async function listSubmissions(
  ctx: AppContext,
  teacherId: string,
  assignmentId: string
): Promise<SubmissionWithStudent[]> {
  await getOwnedAssignment(ctx, teacherId, assignmentId);
  const rows = await ctx.db
    .selectFrom('submissions')
    .innerJoin('users', 'users.id', 'submissions.student_id')
    .selectAll('submissions')
    .select([
      'users.id as u_id',
      'users.email as u_email',
      'users.name as u_name',
      'users.role as u_role',
      'users.status as u_status',
      'users.teacher_group_id as u_teacher_group_id',
      'users.oauth_provider as u_oauth_provider',
      'users.created_at as u_created_at',
      'users.updated_at as u_updated_at',
    ])
    .where('submissions.assignment_id', '=', assignmentId)
    .orderBy('submissions.submitted_at', 'asc')
    .execute();

  return rows.map((row) => {
    const {
      u_id,
      u_email,
      u_name,
      u_role,
      u_status,
      u_teacher_group_id,
      u_oauth_provider,
      u_created_at,
      u_updated_at,
      ...submission
    } = row;
    return {
      ...submission,
      student: {
        id: u_id,
        email: u_email,
        name: u_name,
        role: u_role,
        status: u_status,
        teacher_group_id: u_teacher_group_id,
        oauth_provider: u_oauth_provider,
        created_at: u_created_at,
        updated_at: u_updated_at,
      },
    };
  });
}

export async function gradeSubmission(
  ctx: AppContext,
  teacherId: string,
  submissionId: string,
  input: GradeSubmissionInput
): Promise<Submission> {
  const row = await ctx.db
    .selectFrom('submissions')
    .innerJoin('assignments', 'assignments.id', 'submissions.assignment_id')
    .innerJoin('classes', 'classes.id', 'assignments.class_id')
    .select([
      'submissions.id as submission_id',
      'assignments.points_possible as points_possible',
    ])
    .where('submissions.id', '=', submissionId)
    .where('classes.teacher_id', '=', teacherId)
    .executeTakeFirst();

  if (!row) {
    throw new NotFoundError('Submission not found');
  }
  if (input.grade > row.points_possible) {
    throw new BadRequestError(
      `Grade cannot exceed the assignment maximum of ${row.points_possible} points`
    );
  }

  return ctx.db
    .updateTable('submissions')
    .set({
      grade: input.grade,
      feedback: input.feedback ?? null,
      graded_at: new Date(),
      graded_by: teacherId,
      updated_at: new Date(),
    })
    .where('id', '=', submissionId)
    .returningAll()
    .executeTakeFirstOrThrow();
}
