import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type Agent,
  agent,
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

let h: TestHarness;
let statsAgent: Agent;
let classId: string;
let teacherId: string;

beforeAll(async () => {
  h = await createHarness();
});
afterAll(async () => {
  await destroyHarness(h);
});
beforeEach(async () => {
  await reset(h.ctx);
  const teacher = await createUser(h.ctx, {
    email: 'teacher@test.dev',
    name: 'Terry Teacher',
    password: 'Password123!',
    role: 'teacher',
  });
  const alice = await createUser(h.ctx, {
    email: 'alice@test.dev',
    name: 'Alice',
    password: 'Password123!',
    role: 'student',
  });
  const bob = await createUser(h.ctx, {
    email: 'bob@test.dev',
    name: 'Bob',
    password: 'Password123!',
    role: 'student',
  });

  teacherId = teacher.id;
  const cls = await createClass(h.ctx, teacher.id, { name: 'Chemistry' });
  classId = cls.id;
  await enrollStudent(h.ctx, teacher.id, classId, { studentId: alice.id });
  await enrollStudent(h.ctx, teacher.id, classId, { studentId: bob.id });

  const assignment = await createAssignment(h.ctx, teacher.id, classId, {
    title: 'Lab',
    pointsPossible: 100,
    published: true,
  });
  const s1 = await submitAssignment(h.ctx, alice.id, assignment.id, {
    content: 'a',
  });
  const s2 = await submitAssignment(h.ctx, bob.id, assignment.id, {
    content: 'b',
  });
  await gradeSubmission(h.ctx, teacher.id, s1.id, { grade: 90 });
  await gradeSubmission(h.ctx, teacher.id, s2.id, { grade: 80 });

  statsAgent = await login(h.app, 'alice@test.dev', 'Password123!');
});

describe('statistics API', () => {
  it('requires authentication', async () => {
    const res = await agent(h.app).get('/api/v0/stats/average-grades');
    expect(res.status).toBe(401);
  });

  it('returns the average grade across all classes', async () => {
    const res = await statsAgent.get('/api/v0/stats/average-grades');
    expect(res.status).toBe(200);
    expect(res.body.averageGrade).toBe(85);
    expect(res.body.gradedSubmissions).toBe(2);
  });

  it('caches results in redis', async () => {
    await statsAgent.get('/api/v0/stats/average-grades');
    const cached = await h.ctx.redis.get('stats:average-grades');
    expect(cached).not.toBeNull();
  });

  it('returns the average grade for a class', async () => {
    const res = await statsAgent.get(`/api/v0/stats/average-grades/${classId}`);
    expect(res.body.scope).toBe('class');
    expect(res.body.averageGrade).toBe(85);
  });

  it('404s for an unknown class average', async () => {
    const res = await statsAgent.get(
      '/api/v0/stats/average-grades/00000000-0000-0000-0000-000000000000'
    );
    expect(res.status).toBe(404);
  });

  it('lists teacher and student names', async () => {
    const teachers = await statsAgent.get('/api/v0/stats/teacher-names');
    expect(teachers.body.teachers).toEqual(['Terry Teacher']);
    const students = await statsAgent.get('/api/v0/stats/student-names');
    expect(students.body.students).toEqual(['Alice', 'Bob']);
  });

  it('lists classes with student counts', async () => {
    const res = await statsAgent.get('/api/v0/stats/classes');
    expect(res.body.classes).toHaveLength(1);
    expect(res.body.classes[0].studentCount).toBe(2);
  });

  it('lists students in a class', async () => {
    const res = await statsAgent.get(`/api/v0/stats/classes/${classId}`);
    expect(res.body.students).toHaveLength(2);
    expect(res.body.students[0].name).toBe('Alice');
  });

  it('404s listing students for an unknown class', async () => {
    const res = await statsAgent.get(
      '/api/v0/stats/classes/00000000-0000-0000-0000-000000000000'
    );
    expect(res.status).toBe(404);
  });

  it('returns a null average for a class with no graded submissions', async () => {
    const empty = await createClass(h.ctx, teacherId, { name: 'Empty' });
    const res = await statsAgent.get(
      `/api/v0/stats/average-grades/${empty.id}`
    );
    expect(res.body.averageGrade).toBeNull();
    expect(res.body.gradedSubmissions).toBe(0);
  });
});
