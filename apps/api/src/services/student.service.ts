import type { AppContext } from '../context';
import type { Assignment, Class, Submission } from '../db/types';
import { BadRequestError, NotFoundError } from '../errors';
import { submissionPercentage } from './mappers';
import type { SubmitAssignmentInput } from '../schemas/student.schema';

export interface StudentClass extends Class {
  teacher: { id: string; name: string };
}

export interface AssignmentForStudent extends Assignment {
  submission: Submission | null;
}

export interface GradeEntry {
  submission: Submission;
  assignment: Pick<Assignment, 'id' | 'title' | 'points_possible' | 'class_id'>;
  className: string;
  percentage: number | null;
}

async function assertEnrolled(
  ctx: AppContext,
  studentId: string,
  classId: string
): Promise<void> {
  const enrolled = await ctx.db
    .selectFrom('enrollments')
    .select('id')
    .where('class_id', '=', classId)
    .where('student_id', '=', studentId)
    .executeTakeFirst();
  if (!enrolled) {
    throw new NotFoundError('Class not found');
  }
}

export async function listEnrolledClasses(
  ctx: AppContext,
  studentId: string
): Promise<StudentClass[]> {
  const rows = await ctx.db
    .selectFrom('enrollments')
    .innerJoin('classes', 'classes.id', 'enrollments.class_id')
    .innerJoin('users', 'users.id', 'classes.teacher_id')
    .selectAll('classes')
    .select(['users.id as teacher_uid', 'users.name as teacher_name'])
    .where('enrollments.student_id', '=', studentId)
    .orderBy('classes.name', 'asc')
    .execute();

  return rows.map(({ teacher_uid, teacher_name, ...cls }) => ({
    ...cls,
    teacher: { id: teacher_uid, name: teacher_name },
  }));
}

export async function listClassAssignments(
  ctx: AppContext,
  studentId: string,
  classId: string
): Promise<AssignmentForStudent[]> {
  await assertEnrolled(ctx, studentId, classId);

  const assignments = await ctx.db
    .selectFrom('assignments')
    .selectAll()
    .where('class_id', '=', classId)
    .where('published', '=', true)
    .orderBy('created_at', 'desc')
    .execute();

  if (assignments.length === 0) return [];

  const submissions = await ctx.db
    .selectFrom('submissions')
    .selectAll()
    .where('student_id', '=', studentId)
    .where(
      'assignment_id',
      'in',
      assignments.map((a) => a.id)
    )
    .execute();

  const byAssignment = new Map(submissions.map((s) => [s.assignment_id, s]));
  return assignments.map((assignment) => ({
    ...assignment,
    submission: byAssignment.get(assignment.id) ?? null,
  }));
}

// Loads a published assignment in a class the student is enrolled in.
async function getVisibleAssignment(
  ctx: AppContext,
  studentId: string,
  assignmentId: string
): Promise<Assignment> {
  const assignment = await ctx.db
    .selectFrom('assignments')
    .innerJoin('enrollments', 'enrollments.class_id', 'assignments.class_id')
    .selectAll('assignments')
    .where('assignments.id', '=', assignmentId)
    .where('assignments.published', '=', true)
    .where('enrollments.student_id', '=', studentId)
    .executeTakeFirst();
  if (!assignment) {
    throw new NotFoundError('Assignment not found');
  }
  return assignment;
}

export async function getAssignment(
  ctx: AppContext,
  studentId: string,
  assignmentId: string
): Promise<AssignmentForStudent> {
  const assignment = await getVisibleAssignment(ctx, studentId, assignmentId);
  const submission = await ctx.db
    .selectFrom('submissions')
    .selectAll()
    .where('assignment_id', '=', assignmentId)
    .where('student_id', '=', studentId)
    .executeTakeFirst();
  return { ...assignment, submission: submission ?? null };
}

export async function submitAssignment(
  ctx: AppContext,
  studentId: string,
  assignmentId: string,
  input: SubmitAssignmentInput
): Promise<Submission> {
  await getVisibleAssignment(ctx, studentId, assignmentId);

  const existing = await ctx.db
    .selectFrom('submissions')
    .selectAll()
    .where('assignment_id', '=', assignmentId)
    .where('student_id', '=', studentId)
    .executeTakeFirst();

  if (existing) {
    if (existing.grade != null) {
      throw new BadRequestError(
        'This submission has already been graded and cannot be changed'
      );
    }
    return ctx.db
      .updateTable('submissions')
      .set({
        content: input.content,
        submitted_at: new Date(),
        updated_at: new Date(),
      })
      .where('id', '=', existing.id)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  return ctx.db
    .insertInto('submissions')
    .values({
      assignment_id: assignmentId,
      student_id: studentId,
      content: input.content,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function listGrades(
  ctx: AppContext,
  studentId: string
): Promise<GradeEntry[]> {
  const rows = await ctx.db
    .selectFrom('submissions')
    .innerJoin('assignments', 'assignments.id', 'submissions.assignment_id')
    .innerJoin('classes', 'classes.id', 'assignments.class_id')
    .selectAll('submissions')
    .select([
      'assignments.id as a_id',
      'assignments.title as a_title',
      'assignments.points_possible as a_points',
      'assignments.class_id as a_class_id',
      'classes.name as class_name',
    ])
    .where('submissions.student_id', '=', studentId)
    .where('submissions.grade', 'is not', null)
    .orderBy('submissions.graded_at', 'desc')
    .execute();

  return rows.map((row) => {
    const { a_id, a_title, a_points, a_class_id, class_name, ...submission } =
      row;
    const assignment = {
      id: a_id,
      title: a_title,
      points_possible: a_points,
      class_id: a_class_id,
    };
    return {
      submission,
      assignment,
      className: class_name,
      percentage: submissionPercentage(submission, assignment),
    };
  });
}
