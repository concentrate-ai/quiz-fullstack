import type { Assignment, Submission, User } from '../db/types';

// A user safe to serialize to clients — secrets stripped.
export type PublicUser = Omit<User, 'password_hash' | 'oauth_subject'>;

export function toPublicUser(user: User): PublicUser {
  const { password_hash: _pw, oauth_subject: _sub, ...rest } = user;
  return rest;
}

export function isAssignmentOverdue(
  assignment: Pick<Assignment, 'due_at'>,
  now: Date = new Date()
): boolean {
  return (
    assignment.due_at != null && assignment.due_at.getTime() < now.getTime()
  );
}

export function submissionPercentage(
  submission: Pick<Submission, 'grade'>,
  assignment: Pick<Assignment, 'points_possible'>
): number | null {
  if (submission.grade == null) return null;
  if (assignment.points_possible <= 0) return null;
  return round2((submission.grade / assignment.points_possible) * 100);
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
