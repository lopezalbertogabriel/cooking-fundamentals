// Validates apps/mobile/src/shared/content/data.json against the same
// Zod schemas the app uses at runtime, plus the same cross-reference
// checks (every concept_id referenced in a lesson or quiz item must
// exist in the bundle's concepts list).
//
// Use it as a fast pre-commit check after pasting AI-generated content:
//   pnpm validate
//
// Exits 1 with a path-formatted error list on failure, 0 on success.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { ContentBundleSchema } from "../apps/mobile/src/shared/content/schema";

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataPath = resolve(
  __dirname,
  "../apps/mobile/src/shared/content/data.json",
);

const raw = JSON.parse(readFileSync(dataPath, "utf8"));

const parsed = ContentBundleSchema.safeParse(raw);
if (!parsed.success) {
  console.error("✖ Schema validation failed:");
  for (const issue of parsed.error.issues) {
    const path = issue.path.length > 0 ? issue.path.join(".") : "<root>";
    console.error(`  • ${path}: ${issue.message}`);
  }
  process.exit(1);
}

const bundle = parsed.data;

// Cross-reference checks (mirrors src/shared/content/index.ts).
const conceptIds = new Set(bundle.concepts.map((c) => c.id));
const errors: string[] = [];

for (const lesson of bundle.lessons) {
  for (const cid of lesson.concept_ids) {
    if (!conceptIds.has(cid)) {
      errors.push(`Lesson ${lesson.id}: references unknown concept ${cid}`);
    }
  }
}

for (const item of bundle.quiz_items) {
  if (!conceptIds.has(item.primary_concept_id)) {
    errors.push(
      `Quiz item ${item.id}: references unknown primary_concept ${item.primary_concept_id}`,
    );
  }
  for (const cid of item.secondary_concept_ids ?? []) {
    if (!conceptIds.has(cid)) {
      errors.push(
        `Quiz item ${item.id}: references unknown secondary_concept ${cid}`,
      );
    }
  }
}

if (errors.length > 0) {
  console.error("✖ Cross-reference validation failed:");
  for (const e of errors) {
    console.error(`  • ${e}`);
  }
  process.exit(1);
}

console.log(
  `✔ ${bundle.chapters.length} chapter(s), ${bundle.lessons.length} lesson(s), ` +
    `${bundle.concepts.length} concept(s), ${bundle.quiz_items.length} quiz item(s) — all valid.`,
);
