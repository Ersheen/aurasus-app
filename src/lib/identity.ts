/**
 * AURASUS Identity System
 * 
 * Seed-phrase based anonymous identity:
 * - First visit: generate a 12-word seed phrase → deterministic identity
 * - Same device: seed stored in localStorage → restore identity on re-login
 * - Cross-device: export/import seed phrase OR link Google account
 * - Google OAuth: optional link for cross-device recovery
 */

const SEED_STORAGE_KEY = "aurasus_seed";
const SEED_COOKIE_KEY = "aurasus_seed";

/** BIP39-style wordlist — cyberpunk themed for AURASUS aesthetic */
const SEED_WORDLIST = [
  "vortex", "phantom", "echo", "cypher", "neon", "shadow", "drift", "cipher",
  "aura", "void", "pulse", "glyph", "crypt", "shard", "flux", "veil",
  "grid", "node", "spark", "haze", "prism", "quake", "blade", "flare",
  "frost", "glide", "hover", "jolt", "lumen", "mirage", "nexus", "orbit",
  "phase", "quantum", "radar", "solar", "tidal", "ultra", "vapor", "wired",
  "xenon", "yield", "zenith", "apex", "bloom", "coral", "dusk", "ember",
  "fiber", "grove", "hybrid", "inert", "jade", "karma", "lunar", "manta",
  "nova", "oxide", "pixel", "ridge", "surge", "terra", "unity", "vivid",
  "wisp", "xylo", "amber", "basin", "cider", "delve", "elite", "facet",
  "gleam", "humor", "ivory", "jewel", "knack", "lemon", "marsh", "noble",
  "ocean", "pearl", "quilt", "raven", "satin", "tulip", "umbra", "vigor",
  "waltz", "zonal", "acorn", "bliss", "cliff", "drake", "fable",
  "gamma", "haven", "index", "joker", "koala", "label", "mango", "nacho",
];

/** Generate a new seed phrase (default 12 words) */
export function generateSeedPhrase(wordCount = 12): string {
  const words: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    words.push(SEED_WORDLIST[Math.floor(Math.random() * SEED_WORDLIST.length)]);
  }
  return words.join(" ");
}

/**
 * Derive a deterministic pseudo-user ID from a seed phrase.
 * This is NOT cryptographically secure — it's a stable identifier so the
 * same seed always maps to the same user. The real auth is Supabase's.
 */
export function hashSeed(seed: string): string {
  const SALT = process.env.NEXT_PUBLIC_AURASUS_SALT || "aurasus_default_salt";
  const combined = seed.toLowerCase().trim() + SALT;
  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, "0").slice(0, 16);
}

/** Validate that a seed phrase contains exactly 12 valid words */
export function validateSeedPhrase(phrase: string): boolean {
  const words = phrase.toLowerCase().trim().split(/\s+/);
  if (words.length !== 12) return false;
  return words.every((w) => SEED_WORDLIST.includes(w));
}

/** Get stored seed from localStorage (browser only) */
export function getStoredSeed(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(SEED_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Store seed in localStorage + cookie for SSR access */
export function storeSeed(seed: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SEED_STORAGE_KEY, seed);
    document.cookie = `${SEED_COOKIE_KEY}=${encodeURIComponent(seed)};path=/;max-age=31536000;SameSite=Lax`;
  } catch {
    // localStorage may be unavailable (private browsing, etc.)
  }
}

/** Clear seed from localStorage + cookie */
export function clearStoredSeed(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(SEED_STORAGE_KEY);
    document.cookie = `${SEED_COOKIE_KEY}=;path=/;max-age=0;SameSite=Lax`;
  } catch {
    // silently fail
  }
}

/** Read seed from cookie (for server-side access) */
export function getSeedFromCookie(cookieHeader?: string): string | null {
  const source = cookieHeader || (typeof document !== "undefined" ? document.cookie : "");
  if (!source) return null;
  const match = source.match(new RegExp(`(?:^| )${SEED_COOKIE_KEY}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export { SEED_STORAGE_KEY, SEED_COOKIE_KEY, SEED_WORDLIST };