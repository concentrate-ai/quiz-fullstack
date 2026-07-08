import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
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
} from '../../src/services/teacher.service';
import { resetEnvCache } from '../../src/config/env';
import type { PublicUser } from '../../src/services/mappers';

let h: TestHarness;
let teacher: PublicUser;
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
    email: 'admin@test.dev',
    name: 'Admin',
    password: 'Password123!',
    role: 'admin',
  });
  teacher = await createUser(h.ctx, {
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
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.ANTHROPIC_API_KEY;
  resetEnvCache();
});

describe('chatbot', () => {
  it('requires authentication', async () => {
    const res = await agent(h.app).post('/api/chatbot').send({ message: 'hi' });
    expect(res.status).toBe(401);
  });

  it('validates the message', async () => {
    const a = await login(h.app, 'student@test.dev', 'Password123!');
    const res = await a.post('/api/chatbot').send({ message: '' });
    expect(res.status).toBe(422);
  });

  it('falls back to a grounded stub for a student', async () => {
    const a = await login(h.app, 'student@test.dev', 'Password123!');
    const res = await a.post('/api/chatbot').send({ message: 'What classes?' });
    expect(res.status).toBe(200);
    expect(res.body.grounded).toBe(false);
    expect(res.body.answer).toContain('Student');
  });

  it('summarises teacher context in the stub', async () => {
    const a = await login(h.app, 'teacher@test.dev', 'Password123!');
    const res = await a.post('/api/chatbot').send({ message: 'status?' });
    expect(res.body.answer).toContain('Submissions awaiting grading');
  });

  it('summarises admin context in the stub', async () => {
    const a = await login(h.app, 'admin@test.dev', 'Password123!');
    const res = await a.post('/api/chatbot').send({ message: 'status?' });
    expect(res.body.answer).toContain('Platform users');
  });

  it('calls the LLM when configured', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    resetEnvCache();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          content: [{ type: 'text', text: 'Hello from Claude' }],
        }),
      })
    );

    const a = await login(h.app, 'student@test.dev', 'Password123!');
    const res = await a
      .post('/api/chatbot')
      .send({ message: 'hi', history: [{ role: 'user', content: 'prev' }] });
    expect(res.status).toBe(200);
    expect(res.body.grounded).toBe(true);
    expect(res.body.answer).toBe('Hello from Claude');
  });

  it('surfaces an upstream error as 502', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    resetEnvCache();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    const a = await login(h.app, 'student@test.dev', 'Password123!');
    const res = await a.post('/api/chatbot').send({ message: 'hi' });
    expect(res.status).toBe(502);
  });

  it('includes enrolled class context for a student with a class', async () => {
    const cls = await createClass(h.ctx, teacher.id, { name: 'Algebra' });
    await enrollStudent(h.ctx, teacher.id, cls.id, { studentId: student.id });
    await createAssignment(h.ctx, teacher.id, cls.id, {
      title: 'HW',
      published: true,
    });

    const a = await login(h.app, 'student@test.dev', 'Password123!');
    const res = await a.post('/api/chatbot').send({ message: 'classes?' });
    expect(res.body.answer).toContain('Enrolled classes');
    expect(res.body.answer).toContain('Algebra');
  });

  it('includes taught class context for a teacher with a class', async () => {
    await createClass(h.ctx, teacher.id, { name: 'Geometry' });
    const a = await login(h.app, 'teacher@test.dev', 'Password123!');
    const res = await a.post('/api/chatbot').send({ message: 'classes?' });
    expect(res.body.answer).toContain('Classes taught: Geometry');
  });
});
