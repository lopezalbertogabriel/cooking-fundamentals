import { z } from "zod";

// ID conventions — single letter prefix + snake_case.
//   c_  concept
//   l_  lesson
//   q_  quiz item
//   s_  skill (added in Phase 4-min)
//   ch_ chapter

const ConceptId = z.string().regex(/^c_[a-z0-9_]+$/);
const LessonId = z.string().regex(/^l_[a-z0-9_]+$/);
const QuizItemId = z.string().regex(/^q_[a-z0-9_]+$/);
const ChapterId = z.string().regex(/^ch_[a-z0-9_]+$/);

// Branches are the top-level content groupings. SFAH pillars to start;
// extends as new branches (specialised tracks like spices, plant-based,
// fish, etc.) are added. The original "core / side branch" distinction
// from the brainstorm collapses into the lesson dependency graph —
// "core" branches are simply the ones whose entry-level lessons have
// no requires_lesson_ids; "side" branches gate behind core lessons.
const BranchIdSchema = z.enum(["salt", "fat", "acid", "heat"]);
export type BranchId = z.infer<typeof BranchIdSchema>;

const ConceptSchema = z.object({
  id: ConceptId,
  title: z.string().min(1),
  summary: z.string().min(1), // plain text for v1; swap to markdown when a renderer lands
  difficulty: z.number().int().min(1).max(5),
});

const ChapterSchema = z.object({
  id: ChapterId,
  title: z.string().min(1),
  description: z.string().min(1),
});

const LessonSchema = z.object({
  id: LessonId,
  chapter_id: ChapterId,
  ordinal: z.number().int().nonnegative(),
  title: z.string().min(1),
  intro: z.string().min(1),
  // Concepts taught in this lesson, in teaching order. Concept ids must
  // exist somewhere in the merged bundle (cross-ref validated globally).
  concept_ids: z.array(ConceptId).min(1),
  // Other lessons that must be completed before this lesson unlocks.
  // Cross-branch is allowed and expected — that's how the spiraled
  // curriculum works (e.g. l_salt_601 may require l_fat_101 + l_acid_101).
  // Validated globally for existence + acyclicity.
  requires_lesson_ids: z.array(LessonId).default([]),
});

// Quiz items. v1 ships only MCQ — image-id, image-A/B, tap-to-order
// return for Milestone B. Discriminated union shape so adding new
// types stays additive.
const McqItemSchema = z.object({
  id: QuizItemId,
  type: z.literal("mcq"),
  primary_concept_id: ConceptId,
  secondary_concept_ids: z.array(ConceptId).default([]),
  stem: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  correct_index: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
});

const QuizItemSchema = z.discriminatedUnion("type", [McqItemSchema]);

// Per-file shape: one file per branch. Arrays default to [] so a
// branch can ship a chapter and concepts without lessons yet, etc.
// Empty branches are allowed at this layer; the merged bundle is
// what's required to be non-empty.
//
// `title` / `description` are display metadata for the home branch
// grid and per-branch screens. Distinct from chapter title/description
// since one branch may eventually contain multiple chapters.
export const BranchFileSchema = z.object({
  schema_version: z.literal(1),
  branch_id: BranchIdSchema,
  title: z.string().min(1),
  description: z.string().min(1),
  chapters: z.array(ChapterSchema).default([]),
  concepts: z.array(ConceptSchema).default([]),
  lessons: z.array(LessonSchema).default([]),
  quiz_items: z.array(QuizItemSchema).default([]),
});

// Branch-stamped variants — the loader stamps `branch_id` onto each
// item during merge so the runtime can answer "which branch does
// this concept belong to?" without looking it back up.
const ChapterStampedSchema = ChapterSchema.extend({ branch_id: BranchIdSchema });
const ConceptStampedSchema = ConceptSchema.extend({ branch_id: BranchIdSchema });
const LessonStampedSchema = LessonSchema.extend({ branch_id: BranchIdSchema });
const McqItemStampedSchema = McqItemSchema.extend({ branch_id: BranchIdSchema });
const QuizItemStampedSchema = z.discriminatedUnion("type", [McqItemStampedSchema]);

// Merged-bundle shape: requires at least one of each top-level array
// (otherwise there's nothing to render).
export const ContentBundleSchema = z.object({
  chapters: z.array(ChapterStampedSchema).min(1),
  concepts: z.array(ConceptStampedSchema).min(1),
  lessons: z.array(LessonStampedSchema).min(1),
  quiz_items: z.array(QuizItemStampedSchema).min(1),
});

export type Concept = z.infer<typeof ConceptStampedSchema>;
export type Chapter = z.infer<typeof ChapterStampedSchema>;
export type Lesson = z.infer<typeof LessonStampedSchema>;
export type QuizItem = z.infer<typeof QuizItemStampedSchema>;
export type McqItem = z.infer<typeof McqItemStampedSchema>;
export type BranchFile = z.infer<typeof BranchFileSchema>;
export type ContentBundle = z.infer<typeof ContentBundleSchema>;
