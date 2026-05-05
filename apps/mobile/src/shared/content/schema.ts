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
  // The order concepts are taught in this lesson. Concept ids must exist
  // in the bundle's concepts list (validated separately as a cross-ref).
  concept_ids: z.array(ConceptId).min(1),
});

// Quiz items. v1 ships only MCQ — image-id, image-A/B, tap-to-order
// return for Milestone B per the milestone-A plan. The discriminated
// union shape is set up now so adding new types is an additive change.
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

export const ContentBundleSchema = z.object({
  schema_version: z.literal(1),
  chapters: z.array(ChapterSchema).min(1),
  concepts: z.array(ConceptSchema).min(1),
  lessons: z.array(LessonSchema).min(1),
  quiz_items: z.array(QuizItemSchema).min(1),
});

export type Concept = z.infer<typeof ConceptSchema>;
export type Chapter = z.infer<typeof ChapterSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
export type QuizItem = z.infer<typeof QuizItemSchema>;
export type McqItem = z.infer<typeof McqItemSchema>;
export type ContentBundle = z.infer<typeof ContentBundleSchema>;
