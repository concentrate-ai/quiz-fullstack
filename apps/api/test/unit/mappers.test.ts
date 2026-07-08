import { describe, expect, it } from 'vitest';
import {
  isAssignmentOverdue,
  round2,
  submissionPercentage,
  toPublicUser,
} from '../../src/services/mappers';
import type { User } from '../../src/db/types';

const baseUser: User = {
  id: 'u1',
  email: 'e@x.com',
  name: 'Test User',
  role: 'student',
  status: 'active',
  password_hash: 'super-secret',
  oauth_provider: null,
  oauth_subject: 'sub-123',
  teacher_group_id: null,
  created_at: new Date(),
  updated_at: new Date(),
};

describe('mappers', () => {
  it('strips secrets from a public user', () => {
    const pub = toPublicUser(baseUser);
    expect('password_hash' in pub).toBe(false);
    expect('oauth_subject' in pub).toBe(false);
    expect(pub.email).toBe('e@x.com');
    expect(pub.role).toBe('student');
  });

  it('detects overdue assignments', () => {
    expect(isAssignmentOverdue({ due_at: new Date(Date.now() - 1000) })).toBe(
      true
    );
    expect(
      isAssignmentOverdue({ due_at: new Date(Date.now() + 100_000) })
    ).toBe(false);
    expect(isAssignmentOverdue({ due_at: null })).toBe(false);
  });

  it('computes submission percentages', () => {
    expect(submissionPercentage({ grade: 90 }, { points_possible: 100 })).toBe(
      90
    );
    expect(submissionPercentage({ grade: 45 }, { points_possible: 50 })).toBe(
      90
    );
    expect(
      submissionPercentage({ grade: null }, { points_possible: 100 })
    ).toBe(null);
    expect(submissionPercentage({ grade: 5 }, { points_possible: 0 })).toBe(
      null
    );
  });

  it('rounds to two decimals', () => {
    expect(round2(1.235)).toBe(1.24);
    expect(round2(10)).toBe(10);
  });
});
