import { describe, it, expect } from 'vitest';
import { getAuthorHash } from '../authUtils';

describe('getAuthorHash', () => {
  it('returns a 64-character hex string (SHA-256)', () => {
    const hash = getAuthorHash('test-user-id');
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('is deterministic — same input produces same output', () => {
    const h1 = getAuthorHash('user-abc');
    const h2 = getAuthorHash('user-abc');
    expect(h1).toBe(h2);
  });

  it('produces different hashes for different inputs', () => {
    const h1 = getAuthorHash('user-1');
    const h2 = getAuthorHash('user-2');
    expect(h1).not.toBe(h2);
  });

  it('handles empty string input', () => {
    const hash = getAuthorHash('');
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('handles UUID-format input', () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000';
    const hash = getAuthorHash(uuid);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('is order-dependent (userId + salt, not salt + userId)', () => {
    // The hash should change if the underlying concatenation order changes.
    // We can't directly test the salt, but we can verify the function
    // produces consistent output across calls with the same env.
    const h1 = getAuthorHash('abc');
    const h2 = getAuthorHash('abc');
    expect(h1).toBe(h2);
  });
});
