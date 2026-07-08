import { describe, expect, it } from 'vitest';
import { cn, formatDate, initials } from './utils';

describe('utils', () => {
  it('merges class names and dedupes tailwind conflicts', () => {
    const isHidden = false;
    expect(cn('p-2', 'p-4')).toBe('p-4');
    expect(cn('text-sm', isHidden && 'hidden', 'font-bold')).toBe(
      'text-sm font-bold'
    );
  });

  it('formats dates and handles empty values', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate(undefined)).toBe('—');
    expect(formatDate('2026-01-15T00:00:00.000Z')).toMatch(/2026/);
  });

  it('derives initials from a name', () => {
    expect(initials('Ada Lovelace')).toBe('AL');
    expect(initials('cher')).toBe('C');
    expect(initials('Mary Jane Watson')).toBe('MJ');
  });
});
