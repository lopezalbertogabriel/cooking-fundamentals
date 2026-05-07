// Stable content hash. The mobile app's content cache uses this to
// decide whether to re-pull on launch (cheap meta-only check first;
// only refetch if the hash differs from what's cached).
//
// Hash inputs: every section + every question, in deterministic order.
// We sort by id and JSON.stringify-with-sorted-keys so reordering YAML
// entries doesn't churn the hash.

import { createHash } from "node:crypto";

import type { Question, Section } from "./schema.js";

export function contentHash(
  sections: Section[],
  questions: Question[],
): string {
  const sortedSections = [...sections].sort((a, b) => a.id.localeCompare(b.id));
  const sortedQuestions = [...questions].sort((a, b) => a.id.localeCompare(b.id));
  const payload = stableStringify({
    sections: sortedSections,
    questions: sortedQuestions,
  });
  return createHash("sha256").update(payload).digest("hex").slice(0, 16);
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(
      ([a], [b]) => a.localeCompare(b),
    );
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
