import data from "./data.json";
import { versionHash } from "./hash";
import {
  ContentBundleSchema,
  type Concept,
  type Lesson,
  type QuizItem,
} from "./schema";

// Parse + validate at module load. Bad content fails the app loudly at
// startup with a path-formatted Zod error, never silently halfway through
// a quiz session.
const parsed = ContentBundleSchema.parse(data);

// Cross-reference checks Zod can't express directly.
const conceptIds = new Set(parsed.concepts.map((c) => c.id));

for (const lesson of parsed.lessons) {
  for (const cid of lesson.concept_ids) {
    if (!conceptIds.has(cid)) {
      throw new Error(`Lesson ${lesson.id} references unknown concept ${cid}`);
    }
  }
}

for (const item of parsed.quiz_items) {
  if (!conceptIds.has(item.primary_concept_id)) {
    throw new Error(
      `Quiz item ${item.id} references unknown primary_concept ${item.primary_concept_id}`,
    );
  }
  for (const cid of item.secondary_concept_ids) {
    if (!conceptIds.has(cid)) {
      throw new Error(
        `Quiz item ${item.id} references unknown secondary_concept ${cid}`,
      );
    }
  }
}

export type HashedConcept = Concept & { version_hash: string };
export type HashedQuizItem = QuizItem & { version_hash: string };

const concepts: HashedConcept[] = parsed.concepts.map((c) => ({
  ...c,
  version_hash: versionHash(c),
}));

const quizItems: HashedQuizItem[] = parsed.quiz_items.map((q) => ({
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

export const content = {
  schemaVersion: parsed.schema_version,
  chapters: parsed.chapters,
  concepts,
  lessons: parsed.lessons,
  quizItems,

  conceptById: (id: string): HashedConcept | undefined => conceptById.get(id),
  quizItemsForConcept: (id: string): HashedQuizItem[] =>
    quizItemsByConcept.get(id) ?? [],
  lessonById: (id: string): Lesson | undefined =>
    parsed.lessons.find((l) => l.id === id),
};

export type { Chapter, Concept, Lesson, McqItem, QuizItem } from "./schema";
