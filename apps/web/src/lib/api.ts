import type {
  Assignment,
  AssignmentForStudent,
  AverageGrades,
  ChatMessage,
  ClassRecord,
  GradeEntry,
  Role,
  StatsClass,
  Status,
  StudentClass,
  Submission,
  SubmissionWithStudent,
  TeacherGroup,
  User,
} from './types';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);

  if (options.body != null) {
    headers.set('content-type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = (await res.json().catch(() => null)) as
    { error?: { message?: string; code?: string } } | T | null;

  if (!res.ok) {
    const err = (data as { error?: { message?: string; code?: string } })
      ?.error;
    throw new ApiError(res.status, err?.message ?? 'Request failed', err?.code);
  }
  return data as T;
}

function body(payload: unknown): RequestInit {
  return { body: JSON.stringify(payload) };
}

export const api = {
  // ── Auth ──
  githubLoginUrl: `${API_BASE}/api/auth/oauth/github`,
  async login(email: string, password: string): Promise<User> {
    const { user } = await request<{ user: User }>('/api/auth/login', {
      method: 'POST',
      ...body({ email, password }),
    });
    return user;
  },
  async me(): Promise<User | null> {
    try {
      const { user } = await request<{ user: User }>('/api/auth/me');
      return user;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  logout(): Promise<void> {
    return request<void>('/api/auth/logout', { method: 'POST' });
  },

  // ── Admin: teacher groups ──
  async listTeacherGroups(): Promise<TeacherGroup[]> {
    return (
      await request<{ groups: TeacherGroup[] }>('/api/admin/teacher-groups')
    ).groups;
  },
  async createTeacherGroup(input: {
    name: string;
    description?: string;
  }): Promise<TeacherGroup> {
    return (
      await request<{ group: TeacherGroup }>('/api/admin/teacher-groups', {
        method: 'POST',
        ...body(input),
      })
    ).group;
  },
  deleteTeacherGroup(id: string): Promise<void> {
    return request<void>(`/api/admin/teacher-groups/${id}`, {
      method: 'DELETE',
    });
  },

  // ── Admin: users ──
  async listUsers(filter?: { role?: Role; status?: Status }): Promise<User[]> {
    const params = new URLSearchParams();
    if (filter?.role) params.set('role', filter.role);
    if (filter?.status) params.set('status', filter.status);
    const qs = params.toString();
    return (
      await request<{ users: User[] }>(`/api/admin/users${qs ? `?${qs}` : ''}`)
    ).users;
  },
  async createUser(input: {
    email: string;
    name: string;
    password?: string;
    role: Role;
    teacherGroupId?: string | null;
  }): Promise<User> {
    return (
      await request<{ user: User }>('/api/admin/users', {
        method: 'POST',
        ...body(input),
      })
    ).user;
  },
  async setUserStatus(id: string, status: Status): Promise<User> {
    return (
      await request<{ user: User }>(`/api/admin/users/${id}/status`, {
        method: 'POST',
        ...body({ status }),
      })
    ).user;
  },
  deleteUser(id: string): Promise<void> {
    return request<void>(`/api/admin/users/${id}`, { method: 'DELETE' });
  },

  // ── Teacher ──
  async listClasses(): Promise<ClassRecord[]> {
    return (await request<{ classes: ClassRecord[] }>('/api/teacher/classes'))
      .classes;
  },
  async createClass(input: {
    name: string;
    description?: string;
  }): Promise<ClassRecord> {
    return (
      await request<{ class: ClassRecord }>('/api/teacher/classes', {
        method: 'POST',
        ...body(input),
      })
    ).class;
  },
  deleteClass(id: string): Promise<void> {
    return request<void>(`/api/teacher/classes/${id}`, { method: 'DELETE' });
  },
  async listClassStudents(classId: string): Promise<User[]> {
    return (
      await request<{ students: User[] }>(
        `/api/teacher/classes/${classId}/students`
      )
    ).students;
  },
  async enrollStudent(classId: string, email: string): Promise<User> {
    return (
      await request<{ student: User }>(
        `/api/teacher/classes/${classId}/students`,
        { method: 'POST', ...body({ email }) }
      )
    ).student;
  },
  removeStudent(classId: string, studentId: string): Promise<void> {
    return request<void>(
      `/api/teacher/classes/${classId}/students/${studentId}`,
      { method: 'DELETE' }
    );
  },
  async listClassAssignments(classId: string): Promise<Assignment[]> {
    return (
      await request<{ assignments: Assignment[] }>(
        `/api/teacher/classes/${classId}/assignments`
      )
    ).assignments;
  },
  async createAssignment(
    classId: string,
    input: {
      title: string;
      description?: string;
      pointsPossible?: number;
      published?: boolean;
      dueAt?: string | null;
    }
  ): Promise<Assignment> {
    return (
      await request<{ assignment: Assignment }>(
        `/api/teacher/classes/${classId}/assignments`,
        { method: 'POST', ...body(input) }
      )
    ).assignment;
  },
  async updateAssignment(
    assignmentId: string,
    input: { published?: boolean; title?: string }
  ): Promise<Assignment> {
    return (
      await request<{ assignment: Assignment }>(
        `/api/teacher/assignments/${assignmentId}`,
        { method: 'PATCH', ...body(input) }
      )
    ).assignment;
  },
  async listSubmissions(
    assignmentId: string
  ): Promise<SubmissionWithStudent[]> {
    return (
      await request<{ submissions: SubmissionWithStudent[] }>(
        `/api/teacher/assignments/${assignmentId}/submissions`
      )
    ).submissions;
  },
  async gradeSubmission(
    submissionId: string,
    input: { grade: number; feedback?: string }
  ): Promise<Submission> {
    return (
      await request<{ submission: Submission }>(
        `/api/teacher/submissions/${submissionId}/grade`,
        { method: 'POST', ...body(input) }
      )
    ).submission;
  },

  // ── Student ──
  async listEnrolledClasses(): Promise<StudentClass[]> {
    return (await request<{ classes: StudentClass[] }>('/api/student/classes'))
      .classes;
  },
  async listStudentAssignments(
    classId: string
  ): Promise<AssignmentForStudent[]> {
    return (
      await request<{ assignments: AssignmentForStudent[] }>(
        `/api/student/classes/${classId}/assignments`
      )
    ).assignments;
  },
  async submitAssignment(
    assignmentId: string,
    content: string
  ): Promise<Submission> {
    return (
      await request<{ submission: Submission }>(
        `/api/student/assignments/${assignmentId}/submit`,
        { method: 'POST', ...body({ content }) }
      )
    ).submission;
  },
  async listGrades(): Promise<GradeEntry[]> {
    return (await request<{ grades: GradeEntry[] }>('/api/student/grades'))
      .grades;
  },

  // ── Stats ──
  averageGrades(): Promise<AverageGrades> {
    return request<AverageGrades>('/api/v0/stats/average-grades');
  },
  async statsClasses(): Promise<StatsClass[]> {
    return (await request<{ classes: StatsClass[] }>('/api/v0/stats/classes'))
      .classes;
  },
  async teacherNames(): Promise<string[]> {
    return (
      await request<{ teachers: string[] }>('/api/v0/stats/teacher-names')
    ).teachers;
  },
  async studentNames(): Promise<string[]> {
    return (
      await request<{ students: string[] }>('/api/v0/stats/student-names')
    ).students;
  },

  // ── Chatbot ──
  chat(
    message: string,
    history?: ChatMessage[]
  ): Promise<{ answer: string; grounded: boolean }> {
    return request<{ answer: string; grounded: boolean }>('/api/chatbot', {
      method: 'POST',
      ...body({ message, history }),
    });
  },
};
