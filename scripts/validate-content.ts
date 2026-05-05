// Validates every JSON file in apps/mobile/src/shared/content/branches/
// in two layers — same as the runtime loader does:
//
//   1. Per-file schema (BranchFileSchema). Branch-shaped, branch_id
//      required, arrays may be empty.
//   2. Global merged-bundle checks:
//      - schema (ContentBundleSchema): at least one of each top-level array
//      - duplicate ids across files
//      - cross-references (lesson.chapter_id, lesson.concept_ids,
//        lesson.requires_lesson_ids, quiz primary/secondary concepts)
//      - cycle detection on lesson dependency graph
//
// Run from repo root:  pnpm validate
//
// Exits 1 with all errors listed. Unlike the runtime loader (which
// throws on first issue), the CLI surfaces everything at once so a
// single batch fix can address them all.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  BranchFileSchema,
  ContentBundleSchema,
  type BranchFile,
  type BranchId,
} from "../apps/mobile/src/shared/content/schema";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BRANCHES_DIR = resolve(
  __dirname,
  "../apps/mobile/src/shared/content/branches",
);

const errors: string[] = [];
const log = (msg: string) => errors.push(msg);

// 1. Discover & parse every branch file.
const files = readdirSync(BRANCHES_DIR).filter((f) => f.endsWith(".json"));
const branches: BranchFile[] = [];

for (const file of files) {
  const path = `${BRANCHES_DIR}/${file}`;
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    log(`${file}: invalid JSON — ${err instanceof Error ? err.message : err}`);
    continue;
  }
  const result = BranchFileSchema.safeParse(raw);
  if (!result.success) {
    for (const issue of result.error.issues) {
      const path = issue.path.length > 0 ? issue.path.join(".") : "<root>";
      log(`${file}: ${path} — ${issue.message}`);
    }
    continue;
  }
  // Filename / branch_id consistency check.
  const expected = file.replace(/\.json$/, "");
  if (result.data.branch_id !== expected) {
    log(
      `${file}: branch_id "${result.data.branch_id}" doesn't match filename — expected "${expected}"`,
    );
  }
  branches.push(result.data);
}

if (errors.length > 0) {
  console.error("✖ Per-file validation failed:");
  for (const e of errors) console.error(`  • ${e}`);
  process.exit(1);
}

// 2. Stamp branch_id + merge.
function stamp<T>(items: T[], branch_id: BranchId): (T & { branch_id: BranchId })[] {
  return items.map((item) => ({ ...item, branch_id }));
}

const merged = {
  chapters: branches.flatMap((b) => stamp(b.chapters, b.branch_id)),
  concepts: branches.flatMap((b) => stamp(b.concepts, b.branch_id)),
  lessons: branches.flatMap((b) => stamp(b.lessons, b.branch_id)),
  quiz_items: branches.flatMap((b) => stamp(b.quiz_items, b.branch_id)),
};

// 3. Bundle schema (collects errors instead of throwing).
const bundleResult = ContentBundleSchema.safeParse(merged);
if (!bundleResult.success) {
  for (const issue of bundleResult.error.issues) {
    log(`<merged>: ${issue.path.join(".") || "<root>"} — ${issue.message}`);
  }
}

// 4. Duplicate id checks across the merged tables.
function checkDuplicates<T extends { id: string }>(items: T[], kind: string) {
  const seen = new Map<string, number>();
  for (const item of items) {
    seen.set(item.id, (seen.get(item.id) ?? 0) + 1);
  }
  for (const [id, count] of seen) {
    if (count > 1) log(`Duplicate ${kind} id: ${id} (${count} occurrences)`);
  }
}
checkDuplicates(merged.chapters, "chapter");
checkDuplicates(merged.concepts, "concept");
checkDuplicates(merged.lessons, "lesson");
checkDuplicates(merged.quiz_items, "quiz item");

// 5. Cross-reference checks.
const conceptIds = new Set(merged.concepts.map((c) => c.id));
const lessonIds = new Set(merged.lessons.map((l) => l.id));
const chapterIds = new Set(merged.chapters.map((ch) => ch.id));

for (const lesson of merged.lessons) {
  if (!chapterIds.has(lesson.chapter_id)) {
    log(`Lesson ${lesson.id}: references unknown chapter ${lesson.chapter_id}`);
  }
  for (const cid of lesson.concept_ids) {
    if (!conceptIds.has(cid)) {
      log(`Lesson ${lesson.id}: references unknown concept ${cid}`);
    }
  }
  for (const lid of lesson.requires_lesson_ids) {
    if (!lessonIds.has(lid)) {
      log(`Lesson ${lesson.id}: requires unknown lesson ${lid}`);
    }
  }
}

for (const item of merged.quiz_items) {
  if (!conceptIds.has(item.primary_concept_id)) {
    log(
      `Quiz item ${item.id}: references unknown primary_concept ${item.primary_concept_id}`,
    );
  }
  for (const cid of item.secondary_concept_ids) {
    if (!conceptIds.has(cid)) {
      log(`Quiz item ${item.id}: references unknown secondary_concept ${cid}`);
    }
  }
}

// 6. Cycle detection on lesson dependency graph (DFS w/ tri-color marking).
{
  const adj = new Map<string, string[]>();
  for (const l of merged.lessons) adj.set(l.id, l.requires_lesson_ids);
  const WHITE = 0, GRAY = 1, BLACK = 2;
  const color = new Map<string, number>();
  const cycles: string[] = [];

  const visit = (id: string, path: string[]): void => {
    const c = color.get(id) ?? WHITE;
    if (c === BLACK) return;
    if (c === GRAY) {
      const start = path.indexOf(id);
      cycles.push([...path.slice(start), id].join(" -> "));
      return;
    }
    color.set(id, GRAY);
    path.push(id);
    for (const next of adj.get(id) ?? []) visit(next, path);
    path.pop();
    color.set(id, BLACK);
  };

  for (const id of adj.keys()) visit(id, []);
  for (const c of cycles) log(`Lesson cycle: ${c}`);
}

if (errors.length > 0) {
  console.error("✖ Validation failed:");
  for (const e of errors) console.error(`  • ${e}`);
  process.exit(1);
}

console.log(
  `✔ ${branches.length} branch file(s), ${merged.chapters.length} chapter(s), ` +
    `${merged.lessons.length} lesson(s), ${merged.concepts.length} concept(s), ` +
    `${merged.quiz_items.length} quiz item(s) — all valid.`,
);
