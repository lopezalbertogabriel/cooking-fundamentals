// UUID v4 helper. Used for client-generated idempotency keys (review_log
// attempt_id, session_id). Prefers `crypto.randomUUID()` when present
// (Hermes 0.78+), falls back to Math.random for older runtimes.
//
// Math.random is not cryptographically random, but for a per-user
// idempotency key the collision risk is effectively zero — even at
// 1000 attempts per user, P(collision) ≈ 10⁻³².

export function uuidv4(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (typeof c?.randomUUID === "function") {
    return c.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
