import { describe, it, expect } from 'vitest';
import { leaveDate } from './hr';

describe('leaveDate', () => {
  it('turns a date picker value into the timestamp the backend reads', () => {
    expect(leaveDate('2026-12-14')).toBe('2026-12-14T00:00:00Z');
  });

  it('leaves full timestamps alone', () => {
    expect(leaveDate('2026-12-14T00:00:00Z')).toBe('2026-12-14T00:00:00Z');
  });
});
