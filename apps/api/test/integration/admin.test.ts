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
let adminAgent: Agent;
let admin: PublicUser;

beforeAll(async () => {
  h = await createHarness();
});
afterAll(async () => {
  await destroyHarness(h);
});
beforeEach(async () => {
  await reset(h.ctx);
  admin = await createUser(h.ctx, {
    email: 'admin@test.dev',
    name: 'Admin',
    password: 'Password123!',
    role: 'admin',
  });
  adminAgent = await login(h.app, 'admin@test.dev', 'Password123!');
});

describe('admin: teacher groups', () => {
  it('creates, lists and deletes a group', async () => {
    const created = await adminAgent
      .post('/api/admin/teacher-groups')
      .send({ name: 'Science' });
    expect(created.status).toBe(201);
    const id = created.body.group.id;

    const list = await adminAgent.get('/api/admin/teacher-groups');
    expect(list.body.groups).toHaveLength(1);

    const del = await adminAgent.delete(`/api/admin/teacher-groups/${id}`);
    expect(del.status).toBe(204);
  });

  it('rejects duplicate group names', async () => {
    await adminAgent.post('/api/admin/teacher-groups').send({ name: 'Math' });
    const dup = await adminAgent
      .post('/api/admin/teacher-groups')
      .send({ name: 'Math' });
    expect(dup.status).toBe(409);
  });

  it('returns 404 deleting a missing group', async () => {
    const res = await adminAgent.delete(
      '/api/admin/teacher-groups/00000000-0000-0000-0000-000000000000'
    );
    expect(res.status).toBe(404);
  });

  it('updates a group', async () => {
    const created = await adminAgent
      .post('/api/admin/teacher-groups')
      .send({ name: 'History' });
    const res = await adminAgent
      .patch(`/api/admin/teacher-groups/${created.body.group.id}`)
      .send({ description: 'Humanities' });
    expect(res.status).toBe(200);
    expect(res.body.group.description).toBe('Humanities');
  });
});

describe('admin: users', () => {
  it('creates a user and lists with role filter', async () => {
    const created = await adminAgent.post('/api/admin/users').send({
      email: 'stu@test.dev',
      name: 'Student One',
      password: 'Password123!',
      role: 'student',
    });
    expect(created.status).toBe(201);

    const list = await adminAgent.get('/api/admin/users?role=student');
    expect(list.body.users).toHaveLength(1);
    expect(list.body.users[0].email).toBe('stu@test.dev');
  });

  it('rejects duplicate emails', async () => {
    await adminAgent.post('/api/admin/users').send({
      email: 'dup@test.dev',
      name: 'A',
      password: 'Password123!',
      role: 'student',
    });
    const dup = await adminAgent.post('/api/admin/users').send({
      email: 'dup@test.dev',
      name: 'B',
      password: 'Password123!',
      role: 'student',
    });
    expect(dup.status).toBe(409);
  });

  it('suspends and reinstates a user', async () => {
    const created = await adminAgent.post('/api/admin/users').send({
      email: 'tch@test.dev',
      name: 'Teacher',
      password: 'Password123!',
      role: 'teacher',
    });
    const id = created.body.user.id;

    const suspend = await adminAgent
      .post(`/api/admin/users/${id}/status`)
      .send({ status: 'suspended' });
    expect(suspend.body.user.status).toBe('suspended');

    const reinstate = await adminAgent
      .post(`/api/admin/users/${id}/status`)
      .send({ status: 'active' });
    expect(reinstate.body.user.status).toBe('active');
  });

  it('cannot suspend an admin', async () => {
    const admin = await createUser(h.ctx, {
      email: 'admin2@test.dev',
      name: 'Admin 2',
      password: 'Password123!',
      role: 'admin',
    });
    const res = await adminAgent
      .post(`/api/admin/users/${admin.id}/status`)
      .send({ status: 'suspended' });
    expect(res.status).toBe(403);
  });

  it('updates and deletes a user', async () => {
    const created = await adminAgent.post('/api/admin/users').send({
      email: 'edit@test.dev',
      name: 'Edit Me',
      password: 'Password123!',
      role: 'student',
    });
    const id = created.body.user.id;

    const patched = await adminAgent
      .patch(`/api/admin/users/${id}`)
      .send({ name: 'Edited' });
    expect(patched.body.user.name).toBe('Edited');

    const del = await adminAgent.delete(`/api/admin/users/${id}`);
    expect(del.status).toBe(204);

    const missing = await adminAgent.get(`/api/admin/users/${id}`);
    expect(missing.status).toBe(404);
  });

  it('forbids non-admins', async () => {
    const teacher = await createUser(h.ctx, {
      email: 'plainteacher@test.dev',
      name: 'Teacher',
      password: 'Password123!',
      role: 'teacher',
    });
    void teacher;
    const teacherAgent = await login(
      h.app,
      'plainteacher@test.dev',
      'Password123!'
    );
    const res = await teacherAgent.get('/api/admin/users');
    expect(res.status).toBe(403);
  });
});

describe('admin: extra coverage', () => {
  it('gets a single teacher group and rejects a rename conflict', async () => {
    const a = await adminAgent
      .post('/api/admin/teacher-groups')
      .send({ name: 'Alpha' });
    const b = await adminAgent
      .post('/api/admin/teacher-groups')
      .send({ name: 'Beta' });

    const single = await adminAgent.get(
      `/api/admin/teacher-groups/${a.body.group.id}`
    );
    expect(single.body.group.name).toBe('Alpha');

    const conflict = await adminAgent
      .patch(`/api/admin/teacher-groups/${b.body.group.id}`)
      .send({ name: 'Alpha' });
    expect(conflict.status).toBe(409);
  });

  it('assigns a teacher to a group and filters by status', async () => {
    const group = await adminAgent
      .post('/api/admin/teacher-groups')
      .send({ name: 'Physics Dept' });
    const teacher = await adminAgent.post('/api/admin/users').send({
      email: 'grouped@test.dev',
      name: 'Grouped',
      password: 'Password123!',
      role: 'teacher',
      teacherGroupId: group.body.group.id,
    });
    expect(teacher.body.user.teacher_group_id).toBe(group.body.group.id);

    await adminAgent
      .post(`/api/admin/users/${teacher.body.user.id}/status`)
      .send({ status: 'suspended' });
    const suspended = await adminAgent.get('/api/admin/users?status=suspended');
    expect(suspended.body.users).toHaveLength(1);
  });

  it('rejects updating a user to an existing email', async () => {
    await adminAgent.post('/api/admin/users').send({
      email: 'taken@test.dev',
      name: 'Taken',
      password: 'Password123!',
      role: 'student',
    });
    const other = await adminAgent.post('/api/admin/users').send({
      email: 'free@test.dev',
      name: 'Free',
      password: 'Password123!',
      role: 'student',
    });
    const res = await adminAgent
      .patch(`/api/admin/users/${other.body.user.id}`)
      .send({ email: 'taken@test.dev' });
    expect(res.status).toBe(409);
  });

  it('reassigns a teacher group on update', async () => {
    const group = await adminAgent
      .post('/api/admin/teacher-groups')
      .send({ name: 'Reassign Dept' });
    const teacher = await adminAgent.post('/api/admin/users').send({
      email: 'reassign@test.dev',
      name: 'Reassign',
      password: 'Password123!',
      role: 'teacher',
    });
    const res = await adminAgent
      .patch(`/api/admin/users/${teacher.body.user.id}`)
      .send({ teacherGroupId: group.body.group.id });
    expect(res.body.user.teacher_group_id).toBe(group.body.group.id);
  });

  it('404s deleting or updating status of a missing user', async () => {
    const missing = '00000000-0000-0000-0000-000000000000';
    const del = await adminAgent.delete(`/api/admin/users/${missing}`);
    expect(del.status).toBe(404);
    const status = await adminAgent
      .post(`/api/admin/users/${missing}/status`)
      .send({ status: 'suspended' });
    expect(status.status).toBe(404);
  });

  it('forbids an admin from deleting their own account', async () => {
    const res = await adminAgent.delete(`/api/admin/users/${admin.id}`);
    expect(res.status).toBe(403);
    // The account still exists and the session still works.
    const me = await adminAgent.get('/api/auth/me');
    expect(me.status).toBe(200);
  });

  it('forbids an admin from changing their own status', async () => {
    const res = await adminAgent
      .post(`/api/admin/users/${admin.id}/status`)
      .send({ status: 'suspended' });
    expect(res.status).toBe(403);
  });
});
