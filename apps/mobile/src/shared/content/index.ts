import acidBranch from "./branches/acid.json";
import fatBranch from "./branches/fat.json";
import saltBranch from "./branches/salt.json";
// New branches: import here as branch JSON files are added.
// Each must follow BranchFileSchema (validated below).

import { versionHash } from "./hash";
import {
  BranchFileSchema,
  ContentBundleSchema,
  type BranchId,
  type Concept,
  type Lesson,
  type QuizItem,
} from "./schema";

// All branch files participate in the merge. Adding a new branch is
// (1) drop a `<branch>.json` in branches/, (2) import it above,
// (3) add it to this list. Metro bundles every branch file statically.
const BRANCH_FILES: unknown[] = [saltBranch, fatBranch, acidBranch];

// 1. Per-file validation — each branch file's schema is checked in
//    isolation so a bad file fails with the path scoped to that file.
const validatedBranches = BRANCH_FILES.map((raw, i) => {
  const result = BranchFileSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((iss) => `    • ${iss.path.join(".") || "<root>"}: ${iss.message}`)
      .join("\n");
    throw new Error(
      `Branch file ${i} failed schema validation:\n${issues}`,
    );
  }
  return result.data;
});

// 2. Stamp each item with its branch_id and merge.
function stamp<T>(items: T[], branch_id: BranchId): (T & { branch_id: BranchId })[] {
  return items.map((item) => ({ ...item, branch_id }));
}

const mergedRaw = {
  chapters: validatedBranches.flatMap((b) => stamp(b.chapters, b.branch_id)),
  concepts: validatedBranches.flatMap((b) => stamp(b.concepts, b.branch_id)),
  lessons: validatedBranches.flatMap((b) => stamp(b.lessons, b.branch_id)),
  quiz_items: validatedBranches.flatMap((b) => stamp(b.quiz_items, b.branch_id)),
};

// 3. Merged-bundle validation — confirms the union has at least one
//    of each (otherwise the app has nothing to render).
const bundle = ContentBundleSchema.parse(mergedRaw);

// 4. Cross-reference checks Zod can't express directly.
const conceptIds = new Set(bundle.concepts.map((c) => c.id));
const lessonIds = new Set(bundle.lessons.map((l) => l.id));
const chapterIds = new Set(bundle.chapters.map((ch) => ch.id));

for (const lesson of bundle.lessons) {
  if (!chapterIds.has(lesson.chapter_id)) {
    throw new Error(`Lesson ${lesson.id} references unknown chapter ${lesson.chapter_id}`);
  }
  for (const cid of lesson.concept_ids) {
    if (!conceptIds.has(cid)) {
      throw new Error(`Lesson ${lesson.id} references unknown concept ${cid}`);
    }
  }
  for (const lid of lesson.requires_lesson_ids) {
    if (!lessonIds.has(lid)) {
      throw new Error(`Lesson ${lesson.id} requires unknown lesson ${lid}`);
    }
  }
}

for (const item of bundle.quiz_items) {
  if (!conceptIds.has(item.primary_concept_id)) {
    throw new Error(
      `Quiz item ${item.id} references unknown primary_concept ${item.primary_concept_id}`,
    );
  }
  for (const cid of item.secondary_concept_ids) {
    if (!conceptIds.has(cid)) {
      throw new Error(`Quiz item ${item.id} references unknown secondary_concept ${cid}`);
    }
  }
}

// 5. Cycle detection on the lesson dependency graph. A back-edge in
//    DFS means a cycle. We surface every cycle path found.
{
  const adj = new Map<string, string[]>();
  for (const l of bundle.lessons) adj.set(l.id, l.requires_lesson_ids);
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
  if (cycles.length > 0) {
    throw new Error(`Lesson dependency cycle(s) detected:\n${cycles.map((c) => `    ${c}`).join("\n")}`);
  }
}

// 6. Stamp version_hash on items where ReviewLog references them.
//    Concepts get a hash too in case mastery state ever needs to
//    invalidate on concept rewrites.
export type HashedConcept = Concept & { version_hash: string };
export type HashedQuizItem = QuizItem & { version_hash: string };

const concepts: HashedConcept[] = bundle.concepts.map((c) => ({
  ...c,
  version_hash: versionHash(c),
}));

const quizItems: HashedQuizItem[] = bundle.quiz_items.map((q) => ({
  ...q,
  version_hash: versionHash(q),
}));

const conceptById = new Map(concepts.map((c) => [c.id, c] as const));

const quizItemsByConcept = new Map<string, HashedQuizItem[]>();
for (const q of quizItems) {
  for (const cid of [q.primary_concept_id, ...q.secondary_concept_ids]) {
    const list = quizItemsByConcept.get(cid) ?? [];
    list.push(q);
    quizItemsByConcept.set(cid, list);
  }
}

// Branch summaries — display metadata + grouped lessons + the union of
// concept_ids referenced by this branch's lessons. The home branch grid
// reads from here; per-branch screens (post-Milestone-A) will too.
export type BranchSummary = {
  branch_id: BranchId;
  title: string;
  description: string;
  lessons: Lesson[];
  concept_ids: string[]; // unique, in insertion order
};

const branches: BranchSummary[] = validatedBranches.map((b) => {
  const branchLessons = bundle.lessons.filter((l) => l.branch_id === b.branch_id);
  const conceptIdSet = new Set<string>();
  for (const l of branchLessons) {
    for (const cid of l.concept_ids) conceptIdSet.add(cid);
  }
  return {
    branch_id: b.branch_id,
    title: b.title,
    description: b.description,
    lessons: branchLessons,
    concept_ids: Array.from(conceptIdSet),
  };
});

export const content = {
  branches,
  chapters: bundle.chapters,
  concepts,
  lessons: bundle.lessons,
  quizItems,

  conceptById: (id: string): HashedConcept | undefined => conceptById.get(id),
  quizItemsForConcept: (id: string): HashedQuizItem[] =>
    quizItemsByConcept.get(id) ?? [],
  lessonById: (id: string): Lesson | undefined =>
    bundle.lessons.find((l) => l.id === id),
  branchById: (id: BranchId): BranchSummary | undefined =>
    branches.find((b) => b.branch_id === id),
};

export type { BranchId, Chapter, Concept, Lesson, McqItem, QuizItem } from "./schema";
