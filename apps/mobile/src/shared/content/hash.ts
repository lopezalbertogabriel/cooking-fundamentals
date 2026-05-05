// FNV-1a 32-bit hash, returned as 8-char hex.
//
// Used to stamp a deterministic version_hash onto every concept and quiz
// item at app load. The same hash gets written onto each ReviewLog row
// when the user answers a question, so mastery math stays correct across
// content updates: "the user answered q_salt_timing_1@v3a8b…", not just
// "the user answered q_salt_timing_1".
//
// FNV-1a is overkill-quality for our scale (≤ thousands of items in v1)
// and dependency-free, vs node:crypto (not available in RN by default)
// or expo-crypto (async API forces the loader to be async).

export function fnv1a(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

// Stable JSON: keys sorted recursively so two structurally-equal values
// always serialise to the same string (vs JSON.stringify which preserves
// insertion order).
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const parts = keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`);
  return `{${parts.join(",")}}`;
}

export function versionHash(value: unknown): string {
  return fnv1a(canonicalJson(value));
}
