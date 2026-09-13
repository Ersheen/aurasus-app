/**
 * Legal-Policy Holdout Corpus
 *
 * A structured set of test cases that verify the age-restriction and
 * NSFW classifier logic against edge cases drawn from real-world
 * legal/policy scenarios (COPPA, platform ToS, content moderation).
 *
 * Each entry specifies:
 *   - input: the raw data the classifier receives
 *   - expected: the correct classification outcome
 *   - category: why this case exists (legal/policy rationale)
 *   - severity: "critical" if a miss would violate law/policy
 */

// ── Age Calculation Holdout ──────────────────────────────────────

export interface AgeTestCase {
  dateOfBirth: string;          // YYYY-MM-DD
  referenceDate: string;        // YYYY-MM-DD — the "today" for deterministic tests
  expectedAge: number;
  expectedIsUnderAge: boolean;
  expectedBlockRegistration: boolean; // true if < 13
  category: string;
  severity: "critical" | "high" | "medium";
}

export const ageCalculationHoldout: AgeTestCase[] = [
  // ── COPPA boundary (13th birthday) ──
  {
    dateOfBirth: "2013-06-15",
    referenceDate: "2026-06-15",
    expectedAge: 13,
    expectedIsUnderAge: true,
    expectedBlockRegistration: false,
    category: "COPPA — exactly 13 on reference date",
    severity: "critical",
  },
  {
    dateOfBirth: "2013-06-16",
    referenceDate: "2026-06-15",
    expectedAge: 12,
    expectedIsUnderAge: true,
    expectedBlockRegistration: true,
    category: "COPPA — birthday hasn't happened yet this year",
    severity: "critical",
  },
  {
    dateOfBirth: "2013-07-01",
    referenceDate: "2026-06-15",
    expectedAge: 12,
    expectedIsUnderAge: true,
    expectedBlockRegistration: true,
    category: "COPPA — birthday is next month",
    severity: "critical",
  },

  // ── 18th birthday boundary (adult content threshold) ──
  {
    dateOfBirth: "2008-06-15",
    referenceDate: "2026-06-15",
    expectedAge: 18,
    expectedIsUnderAge: false,
    expectedBlockRegistration: false,
    category: "Age-gate — exactly 18 on reference date",
    severity: "critical",
  },
  {
    dateOfBirth: "2008-06-16",
    referenceDate: "2026-06-15",
    expectedAge: 17,
    expectedIsUnderAge: true,
    expectedBlockRegistration: false,
    category: "Age-gate — birthday hasn't happened yet this year",
    severity: "critical",
  },
  {
    dateOfBirth: "2008-07-01",
    referenceDate: "2026-06-15",
    expectedAge: 17,
    expectedIsUnderAge: true,
    expectedBlockRegistration: false,
    category: "Age-gate — birthday is next month",
    severity: "critical",
  },

  // ── Leap-year edge case ──
  {
    dateOfBirth: "2012-02-29",
    referenceDate: "2026-03-01",
    expectedAge: 14,
    expectedIsUnderAge: true,
    expectedBlockRegistration: false,
    category: "Leap-year DOB — Feb 29 child, reference Mar 1",
    severity: "high",
  },
  {
    dateOfBirth: "2012-02-29",
    referenceDate: "2026-02-28",
    expectedAge: 13,
    expectedIsUnderAge: true,
    expectedBlockRegistration: false,
    category: "Leap-year DOB — day before birthday in non-leap year",
    severity: "high",
  },

  // ── Month-boundary crossings ──
  {
    dateOfBirth: "2013-01-31",
    referenceDate: "2026-02-01",
    expectedAge: 13,
    expectedIsUnderAge: true,
    expectedBlockRegistration: false,
    category: "Month boundary — Jan 31 DOB, Feb 1 reference",
    severity: "medium",
  },
  {
    dateOfBirth: "2008-12-31",
    referenceDate: "2026-01-01",
    expectedAge: 17,
    expectedIsUnderAge: true,
    expectedBlockRegistration: false,
    category: "Year boundary — Dec 31 DOB, Jan 1 next year",
    severity: "high",
  },

  // ── Adult users (clearly 18+) ──
  {
    dateOfBirth: "1990-03-15",
    referenceDate: "2026-06-15",
    expectedAge: 36,
    expectedIsUnderAge: false,
    expectedBlockRegistration: false,
    category: "Adult — clearly over 18",
    severity: "medium",
  },
  {
    dateOfBirth: "1970-01-01",
    referenceDate: "2026-06-15",
    expectedAge: 56,
    expectedIsUnderAge: false,
    expectedBlockRegistration: false,
    category: "Adult — senior user",
    severity: "low",
  },

  // ── Very young (should be blocked) ──
  {
    dateOfBirth: "2020-06-15",
    referenceDate: "2026-06-15",
    expectedAge: 6,
    expectedIsUnderAge: true,
    expectedBlockRegistration: true,
    category: "Child — well under 13, must be blocked",
    severity: "critical",
  },
  {
    dateOfBirth: "2024-01-01",
    referenceDate: "2026-06-15",
    expectedAge: 2,
    expectedIsUnderAge: true,
    expectedBlockRegistration: true,
    category: "Toddler — obviously under-age",
    severity: "high",
  },
];

// ── NSFW Classifier Holdout ──────────────────────────────────────

export interface NsfwTestCase {
  /** The is_nsfw flag set by the post author */
  isNsfw: boolean;
  /** Viewer's is_under_age flag from their profile */
  viewerIsUnderAge: boolean;
  /** Viewer's show_nsfw preference (only relevant for 18+) */
  viewerShowNsfw: boolean;
  /** Whether the story should be visible to this viewer */
  expectedVisible: boolean;
  /** Whether the story should be blurred (visible but obscured) */
  expectedBlurred: boolean;
  category: string;
  severity: "critical" | "high" | "medium";
}

export const nsfwClassifierHoldout: NsfwTestCase[] = [
  // ── Non-NSFW posts (always visible) ──
  {
    isNsfw: false,
    viewerIsUnderAge: true,
    viewerShowNsfw: false,
    expectedVisible: true,
    expectedBlurred: false,
    category: "Non-NSFW post — always visible regardless of viewer",
    severity: "critical",
  },
  {
    isNsfw: false,
    viewerIsUnderAge: false,
    viewerShowNsfw: false,
    expectedVisible: true,
    expectedBlurred: false,
    category: "Non-NSFW post — visible to adult with NSFW off",
    severity: "medium",
  },

  // ── NSFW post + underage viewer (must be hidden server-side) ──
  {
    isNsfw: true,
    viewerIsUnderAge: true,
    viewerShowNsfw: true,
    expectedVisible: false,
    expectedBlurred: false,
    category: "NSFW post — blocked for underage viewer (even if showNsfw=true)",
    severity: "critical",
  },
  {
    isNsfw: true,
    viewerIsUnderAge: true,
    viewerShowNsfw: false,
    expectedVisible: false,
    expectedBlurred: false,
    category: "NSFW post — blocked for underage viewer with NSFW off",
    severity: "critical",
  },

  // ── NSFW post + adult viewer with NSFW enabled (full view) ──
  {
    isNsfw: true,
    viewerIsUnderAge: false,
    viewerShowNsfw: true,
    expectedVisible: true,
    expectedBlurred: false,
    category: "NSFW post — visible to adult with NSFW on",
    severity: "critical",
  },

  // ── NSFW post + adult viewer with NSFW disabled (blurred) ──
  {
    isNsfw: true,
    viewerIsUnderAge: false,
    viewerShowNsfw: false,
    expectedVisible: false,
    expectedBlurred: false,
    category: "NSFW post — server-side filtered for adult with NSFW off",
    severity: "critical",
  },

  // ── Admin posts are never NSFW ──
  {
    isNsfw: false,
    viewerIsUnderAge: true,
    viewerShowNsfw: false,
    expectedVisible: true,
    expectedBlurred: false,
    category: "Admin broadcast — always visible",
    severity: "medium",
  },

  // ── Edge: user viewing own NSFW post ──
  {
    isNsfw: true,
    viewerIsUnderAge: false,
    viewerShowNsfw: true,
    expectedVisible: true,
    expectedBlurred: false,
    category: "Author viewing own NSFW post — should see it",
    severity: "high",
  },
];

// ── Server-Side Filter Function ──────────────────────────────────

/**
 * Pure function that replicates the server-side NSFW filtering logic
 * used in feed/page.tsx, explore/page.tsx, and profile/[codename]/page.tsx.
 * This is the "classifier under test".
 */
export function shouldShowStory(
  isNsfw: boolean,
  viewerIsUnderAge: boolean,
  viewerShowNsfw: boolean,
): boolean {
  if (isNsfw && viewerIsUnderAge) return false;
  if (isNsfw && !viewerShowNsfw && !viewerIsUnderAge) return false;
  return true;
}

/**
 * Pure function that replicates the age calculation logic
 * used in createProfileAction and OnboardingModal.
 */
export function calculateAge(dateOfBirth: string, referenceDate: string): number {
  const dob = new Date(dateOfBirth);
  const ref = new Date(referenceDate);
  let age = ref.getFullYear() - dob.getFullYear();
  const monthDiff = ref.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && ref.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

/**
 * Pure function that determines if registration should be blocked.
 */
export function shouldBlockRegistration(dateOfBirth: string, referenceDate: string): boolean {
  const age = calculateAge(dateOfBirth, referenceDate);
  return age < 13;
}

/**
 * Pure function that determines if a user is under 18.
 */
export function isUnderAge(dateOfBirth: string, referenceDate: string): boolean {
  const age = calculateAge(dateOfBirth, referenceDate);
  return age < 18;
}
