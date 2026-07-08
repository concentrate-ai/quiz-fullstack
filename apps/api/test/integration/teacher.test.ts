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
import type { PublicUser } from '../../src/services/mappers';

let h: TestHarness;
let teacherAgent: Agent;
let student: PublicUser;

beforeAll(async () => {
  h = await createHarness();
});
afterAll(async () => {
  await destroyHarness(h);
});
beforeEach(async () => {
  await reset(h.ctx);
  await createUser(h.ctx, {
    email: 'teacher@test.dev',
    name: 'Teacher',
    password: 'Password123!',
    role: 'teacher',
  });
  student = await createUser(h.ctx, {
    email: 'student@test.dev',
    name: 'Student',
    password: 'Password123!',
    role: 'student',
  });
  teacherAgent = await login(h.app, 'teacher@test.dev', 'Password123!');
});

async function createClass(name = 'Physics'): Promise<string> {
  const res = await teacherAgent.post('/api/teacher/classes').send({ name });
  return res.body.class.id;
}

describe('teacher: classes & enrollment', () => {
  it('creates and lists classes', async () => {
    await createClass('Physics');
    const list = await teacherAgent.get('/api/teacher/classes');
    expect(list.body.classes).toHaveLength(1);
    expect(list.body.classes[0].name).toBe('Physics');
  });

  it('enrolls a student by email and lists them', async () => {
    const classId = await createClass();
    const enroll = await teacherAgent
      .post(`/api/teacher/classes/${classId}/students`)
      .send({ email: 'student@test.dev' });
    expect(enroll.status).toBe(201);

    const students = await teacherAgent.get(
      `/api/teacher/classes/${classId}/students`
    );
    expect(students.body.students).toHaveLength(1);
  });

  it('rejects enrolling the same student twice', async () => {
    const classId = await createClass();
    await teacherAgent
      .post(`/api/teacher/classes/${classId}/students`)
      .send({ studentId: student.id });
    const dup = await teacherAgent
      .post(`/api/teacher/classes/${classId}/students`)
      .send({ studentId: student.id });
    expect(dup.status).toBe(409);
  });

  it('removes a student', async () => {
    const classId = await createClass();
    await teacherAgent
      .post(`/api/teacher/classes/${classId}/students`)
      .send({ studentId: student.id });
    const del = await teacherAgent.delete(
      `/api/teacher/classes/${classId}/students/${student.id}`
    );
    expect(del.status).toBe(204);
  });

  it('prevents access to another teacher class (404)', async () => {
    const classId = await createClass();
    await createUser(h.ctx, {
      email: 'other@test.dev',
      name: 'Other',
      password: 'Password123!',
      role: 'teacher',
    });
    const otherAgent = await login(h.app, 'other@test.dev', 'Password123!');
    const res = await otherAgent.get(`/api/teacher/classes/${classId}`);
    expect(res.status).toBe(404);
  });
});

describe('teacher: assignments & grading', () => {
  it('runs the full assignment lifecycle', async () => {
    const classId = await createClass();
    await teacherAgent
      .post(`/api/teacher/classes/${classId}/students`)
      .send({ studentId: student.id });

    const assignment = await teacherAgent
      .post(`/api/teacher/classes/${classId}/assignments`)
      .send({ title: 'HW1', pointsPossible: 50, published: true });
    expect(assignment.status).toBe(201);
    const assignmentId = assignment.body.assignment.id;

    // Student submits (via the student API).
    const studentAgent = await login(h.app, 'student@test.dev', 'Password123!');
    const submit = await studentAgent
      .post(`/api/student/assignments/${assignmentId}/submit`)
      .send({ content: 'My answer' });
    expect(submit.status).toBe(201);
    const submissionId = submit.body.submission.id;

    // Teacher grades.
    const grade = await teacherAgent
      .post(`/api/teacher/submissions/${submissionId}/grade`)
      .send({ grade: 45, feedback: 'Nice' });
    expect(grade.status).toBe(200);
    expect(grade.body.submission.grade).toBe(45);

    const submissions = await teacherAgent.get(
      `/api/teacher/assignments/${assignmentId}/submissions`
    );
    expect(submissions.body.submissions[0].student.email).toBe(
      'student@test.dev'
    );
  });

  it('rejects a grade above the maximum', async () => {
    const classId = await createClass();
    await teacherAgent
      .post(`/api/teacher/classes/${classId}/students`)
      .send({ studentId: student.id });
    const assignment = await teacherAgent
      .post(`/api/teacher/classes/${classId}/assignments`)
      .send({ title: 'HW', pointsPossible: 10, published: true });
    const studentAgent = await login(h.app, 'student@test.dev', 'Password123!');
    const submit = await studentAgent
      .post(`/api/student/assignments/${assignment.body.assignment.id}/submit`)
      .send({ content: 'x' });
    const grade = await teacherAgent
      .post(`/api/teacher/submissions/${submit.body.submission.id}/grade`)
      .send({ grade: 999 });
    expect(grade.status).toBe(400);
  });

  it('toggles publish state', async () => {
    const classId = await createClass();
    const assignment = await teacherAgent
      .post(`/api/teacher/classes/${classId}/assignments`)
      .send({ title: 'Draft', published: false });
    const patched = await teacherAgent
      .patch(`/api/teacher/assignments/${assignment.body.assignment.id}`)
      .send({ published: true });
    expect(patched.body.assignment.published).toBe(true);
  });

  it('lists and deletes assignments', async () => {
    const classId = await createClass();
    const created = await teacherAgent
      .post(`/api/teacher/classes/${classId}/assignments`)
      .send({ title: 'To delete' });
    const list = await teacherAgent.get(
      `/api/teacher/classes/${classId}/assignments`
    );
    expect(list.body.assignments).toHaveLength(1);

    const del = await teacherAgent.delete(
      `/api/teacher/assignments/${created.body.assignment.id}`
    );
    expect(del.status).toBe(204);
  });

  it('404s for an unknown assignment', async () => {
    const res = await teacherAgent.get(
      '/api/teacher/assignments/00000000-0000-0000-0000-000000000000'
    );
    expect(res.status).toBe(404);
  });
});

describe('teacher: edge cases', () => {
  it('updates a class', async () => {
    const classId = await createClass('Old name');
    const res = await teacherAgent
      .patch(`/api/teacher/classes/${classId}`)
      .send({ name: 'New name', description: 'Updated' });
    expect(res.body.class.name).toBe('New name');
  });

  it('404s enrolling an unknown email', async () => {
    const classId = await createClass();
    const res = await teacherAgent
      .post(`/api/teacher/classes/${classId}/students`)
      .send({ email: 'nobody@test.dev' });
    expect(res.status).toBe(404);
  });

  it('rejects enrolling a non-student account', async () => {
    const classId = await createClass();
    const res = await teacherAgent
      .post(`/api/teacher/classes/${classId}/students`)
      .send({ email: 'teacher@test.dev' });
    expect(res.status).toBe(404);
  });

  it('validates the enrollment body (exactly one identifier)', async () => {
    const classId = await createClass();
    const res = await teacherAgent
      .post(`/api/teacher/classes/${classId}/students`)
      .send({});
    expect(res.status).toBe(422);
  });

  it('404s removing a student who is not enrolled', async () => {
    const classId = await createClass();
    const res = await teacherAgent.delete(
      `/api/teacher/classes/${classId}/students/${student.id}`
    );
    expect(res.status).toBe(404);
  });

  it('deletes a class', async () => {
    const classId = await createClass();
    const del = await teacherAgent.delete(`/api/teacher/classes/${classId}`);
    expect(del.status).toBe(204);
  });

  it('404s grading a submission in another teacher class', async () => {
    const res = await teacherAgent
      .post(
        '/api/teacher/submissions/00000000-0000-0000-0000-000000000000/grade'
      )
      .send({ grade: 10 });
    expect(res.status).toBe(404);
  });
});
