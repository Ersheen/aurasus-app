import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { checkRateLimit } from '../rateLimit';

describe('checkRateLimit', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows the first request for a new IP', () => {
    expect(checkRateLimit('1.2.3.4')).toBe(true);
  });

  it('allows up to 20 requests within the window', () => {
    const ip = '10.0.0.1';
    for (let i = 0; i < 20; i++) {
      expect(checkRateLimit(ip)).toBe(true);
    }
  });

  it('blocks the 21st request within the window', () => {
    const ip = '10.0.0.2';
    for (let i = 0; i < 20; i++) {
      checkRateLimit(ip);
    }
    expect(checkRateLimit(ip)).toBe(false);
  });

  it('resets the window after 60 seconds', () => {
    const ip = '10.0.0.3';
    for (let i = 0; i < 20; i++) {
      checkRateLimit(ip);
    }
    // Exhausted
    expect(checkRateLimit(ip)).toBe(false);

    // Advance 61 seconds
    vi.advanceTimersByTime(61_000);

    // Should allow again
    expect(checkRateLimit(ip)).toBe(true);
  });

  it('tracks different IPs independently', () => {
    const ip1 = '192.168.1.1';
    const ip2 = '192.168.1.2';

    for (let i = 0; i < 20; i++) {
      checkRateLimit(ip1);
    }
    // ip1 exhausted, ip2 still fine
    expect(checkRateLimit(ip1)).toBe(false);
    expect(checkRateLimit(ip2)).toBe(true);
  });

  it('does not reset early (within 59 seconds)', () => {
    const ip = '10.0.0.4';
    for (let i = 0; i < 20; i++) {
      checkRateLimit(ip);
    }
    vi.advanceTimersByTime(59_000);
    expect(checkRateLimit(ip)).toBe(false);
  });
});
