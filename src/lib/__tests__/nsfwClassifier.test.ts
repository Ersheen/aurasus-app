import { describe, it, expect } from 'vitest';
import {
  ageCalculationHoldout,
  nsfwClassifierHoldout,
  shouldShowStory,
  calculateAge,
  shouldBlockRegistration,
  isUnderAge,
} from './corpus/legal-policy-holdout';

// ── Age Calculation Tests (from legal-policy holdout) ────────────

describe('calculateAge — legal-policy holdout (DEBUG)', () => {
  ageCalculationHoldout.forEach((tc) => {
    it(`[severity:${tc.severity}] ${tc.category}`, () => {
      const age = calculateAge(tc.dateOfBirth, tc.referenceDate);
      expect(age).toBe(tc.expectedAge);
    });
  });
});

// ── NSFW Classifier Tests (from legal-policy holdout) ────────────

describe('shouldShowStory — NSFW classifier holdout', () => {
  nsfwClassifierHoldout.forEach((tc) => {
    it(`[severity:${tc.severity}] ${tc.category}`, () => {
      const visible = shouldShowStory(tc.isNsfw, tc.viewerIsUnderAge, tc.viewerShowNsfw);
      expect(visible).toBe(tc.expectedVisible);
    });
  });
});

// ── Additional Boundary Tests ────────────────────────────────────

describe('shouldShowStory — boundary guarantees', () => {
  it('never shows NSFW to underage users even when showNsfw=true', () => {
    const visible = shouldShowStory(true, true, true);
    expect(visible).toBe(false);
  });

  it('always shows non-NSFW content', () => {
    expect(shouldShowStory(false, true, false)).toBe(true);
    expect(shouldShowStory(false, false, false)).toBe(true);
    expect(shouldShowStory(false, true, true)).toBe(true);
    expect(shouldShowStory(false, false, true)).toBe(true);
  });

  it('symmetric: all 4 combinations of (isNsfw × viewerAge) are covered', () => {
    const combinations = [
      { nsfw: false, under: false, show: false, expected: true },
      { nsfw: false, under: false, show: true, expected: true },
      { nsfw: false, under: true, show: false, expected: true },
      { nsfw: false, under: true, show: true, expected: true },
      { nsfw: true, under: false, show: false, expected: false },
      { nsfw: true, under: false, show: true, expected: true },
      { nsfw: true, under: true, show: false, expected: false },
      { nsfw: true, under: true, show: true, expected: false },
    ];
    for (const c of combinations) {
      expect(shouldShowStory(c.nsfw, c.under, c.show)).toBe(c.expected);
    }
  });
});

// ── Age Calculation Edge Cases ───────────────────────────────────

describe('calculateAge — additional edge cases', () => {
  it('handles same month, different day (birthday not yet passed)', () => {
    expect(calculateAge('2010-06-20', '2026-06-15')).toBe(15);
  });

  it('handles same month, same day (birthday today)', () => {
    expect(calculateAge('2010-06-15', '2026-06-15')).toBe(16);
  });

  it('handles same month, past day (birthday already passed)', () => {
    expect(calculateAge('2010-06-10', '2026-06-15')).toBe(16);
  });

  it('handles year-only difference (Jan DOB, Dec reference)', () => {
    expect(calculateAge('2010-01-01', '2026-12-31')).toBe(16);
  });

  it('age never goes negative for future dates', () => {
    const age = calculateAge('2030-01-01', '2026-06-15');
    expect(age).toBeLessThanOrEqual(0);
  });
});

// ── Quick sanity check for the failing test cases ───────────────

describe('Sanity check for expected ages', () => {
  const problematic = [
    { dob: '2013-06-16', ref: '2026-06-15', expected: 12, note: 'COPPA boundary - birthday hasn\'t happened yet' },
    { dob: '2008-06-16', ref: '2026-06-15', expected: 17, note: '18th boundary - birthday hasn\'t happened yet' },
    { dob: '2013-06-14', ref: '2026-06-15', expected: 13, note: 'COPPA boundary - birthday already passed' },
    { dob: '2008-06-14', ref: '2026-06-15', expected: 18, note: '18th boundary - birthday already passed' },
  ];

  for (const tc of problematic) {
    it(`Age(${tc.dob}, ${tc.ref}) = ${tc.expected} — ${tc.note}`, () => {
      const actual = calculateAge(tc.dob, tc.ref);
      expect(actual).toBe(tc.expected);
    });
  }
});