export type Role = 'admin' | 'teacher' | 'student';
export type Status = 'active' | 'suspended';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: Status;
  teacher_group_id: string | null;
  oauth_provider: string | null;
  created_at: string;
  updated_at: string;
}

export interface TeacherGroup {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClassRecord {
  id: string;
  name: string;
  description: string | null;
  teacher_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentClass extends ClassRecord {
  teacher: { id: string; name: string };
}

export interface Assignment {
  id: string;
  class_id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  points_possible: number;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export interface Submission {
  id: string;
  assignment_id: string;
  student_id: string;
  content: string;
  submitted_at: string;
  grade: number | null;
  feedback: string | null;
  graded_at: string | null;
  graded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubmissionWithStudent extends Submission {
  student: User;
}

export interface AssignmentForStudent extends Assignment {
  submission: Submission | null;
}

export interface GradeEntry {
  submission: Submission;
  assignment: {
    id: string;
    title: string;
    points_possible: number;
    class_id: string;
  };
  className: string;
  percentage: number | null;
}

export interface AverageGrades {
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

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}
