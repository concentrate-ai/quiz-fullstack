import type {
  ColumnType,
  Generated,
  Selectable,
  Insertable,
  Updateable,
} from 'kysely';

export type UserRole = 'admin' | 'teacher' | 'student';
export type UserStatus = 'active' | 'suspended';

type Timestamp = ColumnType<Date, Date | string | undefined, Date | string>;

export interface UsersTable {
  id: Generated<string>;
  email: string;
  name: string;
  role: UserRole;
  status: ColumnType<UserStatus, UserStatus | undefined, UserStatus>;
  password_hash: string | null;
  oauth_provider: string | null;
  oauth_subject: string | null;
  teacher_group_id: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface TeacherGroupsTable {
  id: Generated<string>;
  name: string;
  description: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ClassesTable {
  id: Generated<string>;
  name: string;
  description: string | null;
  teacher_id: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface EnrollmentsTable {
  id: Generated<string>;
  class_id: string;
  student_id: string;
  created_at: Timestamp;
}

export interface AssignmentsTable {
  id: Generated<string>;
  class_id: string;
  title: string;
  description: string | null;
  due_at: ColumnType<
    Date | null,
    Date | string | null | undefined,
    Date | string | null
  >;
  points_possible: ColumnType<number, number | undefined, number>;
  published: ColumnType<boolean, boolean | undefined, boolean>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface SubmissionsTable {
  id: Generated<string>;
  assignment_id: string;
  student_id: string;
  content: string;
  submitted_at: Timestamp;
  grade: ColumnType<number | null, number | null | undefined, number | null>;
  feedback: string | null;
  graded_at: ColumnType<
    Date | null,
    Date | string | null | undefined,
    Date | string | null
  >;
  graded_by: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Database {
  users: UsersTable;
  teacher_groups: TeacherGroupsTable;
  classes: ClassesTable;
  enrollments: EnrollmentsTable;
  assignments: AssignmentsTable;
  submissions: SubmissionsTable;
}

// Convenience row types.
export type User = Selectable<UsersTable>;
export type NewUser = Insertable<UsersTable>;
export type UserUpdate = Updateable<UsersTable>;

export type TeacherGroup = Selectable<TeacherGroupsTable>;
export type NewTeacherGroup = Insertable<TeacherGroupsTable>;
export type TeacherGroupUpdate = Updateable<TeacherGroupsTable>;

export type Class = Selectable<ClassesTable>;
export type NewClass = Insertable<ClassesTable>;
export type ClassUpdate = Updateable<ClassesTable>;

export type Enrollment = Selectable<EnrollmentsTable>;

export type Assignment = Selectable<AssignmentsTable>;
export type NewAssignment = Insertable<AssignmentsTable>;
export type AssignmentUpdate = Updateable<AssignmentsTable>;

export type Submission = Selectable<SubmissionsTable>;
export type NewSubmission = Insertable<SubmissionsTable>;
export type SubmissionUpdate = Updateable<SubmissionsTable>;
