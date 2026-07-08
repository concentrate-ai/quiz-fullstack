import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type Agent,
  createHarness,
  destroyHarness,
  login,
  reset,
  type TestHarness,
} from '../helpers/app';
import { createUser } from '../../src/services/admin.service';
import {
  createAssignment,
  createClass,
  enrollStudent,
  gradeSubmission,
} from '../../src/services/teacher.service';
import { submitAssignment } from '../../src/services/student.service';
import type { PublicUser } from '../../src/services/mappers';

let h: TestHarness;
let studentAgent: Agent;
let teacher: PublicUser;
let student: PublicUser;
let classId: string;
let publishedId: string;

beforeAll(async () => {
  h = await createHarness();
});
afterAll(async () => {
  await destroyHarness(h);
});
beforeEach(async () => {
  await reset(h.ctx);
  teacher = await createUser(h.ctx, {
    email: 'teacher@test.dev',
    name: 'Terry Teacher',
    password: 'Password123!',
    role: 'teacher',
  });
  student = await createUser(h.ctx, {
    email: 'student@test.dev',
    name: 'Student',
    password: 'Password123!',
    role: 'student',
  });
  const cls = await createClass(h.ctx, teacher.id, { name: 'Biology' });
  classId = cls.id;
  await enrollStudent(h.ctx, teacher.id, classId, { studentId: student.id });
  const published = await createAssignment(h.ctx, teacher.id, classId, {
    title: 'Cells',
    pointsPossible: 100,
    published: true,
  });
  publishedId = published.id;
  await createAssignment(h.ctx, teacher.id, classId, {
    title: 'Hidden draft',
    published: false,
  });
  studentAgent = await login(h.app, 'student@test.dev', 'Password123!');
});

describe('student experience', () => {
  it('lists enrolled classes with the teacher name', async () => {
    const res = await studentAgent.get('/api/student/classes');
    expect(res.body.classes).toHaveLength(1);
    expect(res.body.classes[0].teacher.name).toBe('Terry Teacher');
  });

  it('only sees published assignments', async () => {
    const res = await studentAgent.get(
      `/api/student/classes/${classId}/assignments`
    );
    expect(res.body.assignments).toHaveLength(1);
    expect(res.body.assignments[0].title).toBe('Cells');
  });

  it('submits and can resubmit before grading', async () => {
    const first = await studentAgent
      .post(`/api/student/assignments/${publishedId}/submit`)
      .send({ content: 'First attempt' });
    expect(first.status).toBe(201);

    const second = await studentAgent
      .post(`/api/student/assignments/${publishedId}/submit`)
      .send({ content: 'Second attempt' });
    expect(second.status).toBe(201);

    const detail = await studentAgent.get(
      `/api/student/assignments/${publishedId}`
    );
    expect(detail.body.assignment.submission.content).toBe('Second attempt');
  });

  it('cannot resubmit once graded and shows the grade', async () => {
    const submission = await submitAssignment(h.ctx, student.id, publishedId, {
      content: 'Answer',
    });
    await gradeSubmission(h.ctx, teacher.id, submission.id, {
      grade: 88,
      feedback: 'Solid',
    });

    const resubmit = await studentAgent
      .post(`/api/student/assignments/${publishedId}/submit`)
      .send({ content: 'Trying again' });
    expect(resubmit.status).toBe(400);

    const grades = await studentAgent.get('/api/student/grades');
    expect(grades.body.grades).toHaveLength(1);
    expect(grades.body.grades[0].submission.grade).toBe(88);
    expect(grades.body.grades[0].percentage).toBe(88);
  });

  it('returns 404 for assignments in classes it is not enrolled in', async () => {
    const other = await createUser(h.ctx, {
      email: 'lonely@test.dev',
      name: 'Lonely',
      password: 'Password123!',
      role: 'student',
    });
    void other;
    const lonelyAgent = await login(h.app, 'lonely@test.dev', 'Password123!');
    const res = await lonelyAgent.get(
      `/api/student/assignments/${publishedId}`
    );
    expect(res.status).toBe(404);
  });

  it('404s listing assignments for a class it is not enrolled in', async () => {
    await createUser(h.ctx, {
      email: 'outsider@test.dev',
      name: 'Outsider',
      password: 'Password123!',
      role: 'student',
    });
    const outsider = await login(h.app, 'outsider@test.dev', 'Password123!');
    const res = await outsider.get(
      `/api/student/classes/${classId}/assignments`
    );
    expect(res.status).toBe(404);
  });
});
