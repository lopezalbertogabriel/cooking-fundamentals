// Zod schemas for the YAML authoring format. Mirrors the DB schema
// in supabase/migrations/20260508120000_redesign_schema.sql but lives
// here because the seed script is the only place that reads YAML —
// the mobile bundle never sees these files.

import { z } from "zod";

const SectionId = z.string().regex(/^s_[a-z0-9_]+$/, {
  message: "section id must match ^s_[a-z0-9_]+$",
});
const QuestionId = z.string().regex(/^q_[a-z0-9_]+$/, {
  message: "question id must match ^q_[a-z0-9_]+$",
});

// Full Bloom-style ladder, L1-L5. Each section's nodes array picks
// the levels it actually uses; questions at levels the section never
// references are dormant — they live in the table but the engine
// never selects them. Authors can stage harder questions ahead of
// where their section currently teaches.
const CognitiveLevel = z.number().int().min(1).max(5);

const BodyBlock = z.object({
  title: z.string().min(1),
  body: z.string().min(1),
});

const TheoryNode = z.object({
  kind: z.literal("theory"),
});

const PracticeNode = z.object({
  kind: z.literal("practice"),
  level: CognitiveLevel,
});

const Node = z.discriminatedUnion("kind", [TheoryNode, PracticeNode]);

const Section = z
  .object({
    id: SectionId,
    ordinal: z.number().int().nonnegative(),
    branch: z.string().min(1).optional(),
    title: z.string().min(1),
    body_blocks: z.array(BodyBlock).min(1),
    nodes: z.array(Node).min(1),
    sources: z.array(z.string().min(1)).default([]),
    // Optional asset key for the mobile illustration registry.
    // No validation against actual bundled assets — runtime falls
    // back to a placeholder if the key is unknown.
    illustration: z.string().min(1).optional(),
  })
  .refine((s) => s.nodes[0]?.kind === "theory", {
    message: "first node must be { kind: 'theory' }",
    path: ["nodes", 0],
  })
  .refine((s) => s.nodes.slice(1).every((n) => n.kind === "practice"), {
    message: "all nodes after the first must be { kind: 'practice', level: 1..5 }",
    path: ["nodes"],
  });

export const SectionsFile = z.object({
  sections: z.array(Section).min(1),
});

const Question = z.object({
  id: QuestionId,
  // Single section FK. Cross-branch ◆ pulls questions where section_id
  // is in the user's mastered set — no need for multi-targeting in v1.
  // (m2m deferred; the table is additive if real multi-section recap
  // questions become a use case.)
  section_id: SectionId,
  cognitive_level: CognitiveLevel,
  stem: z.string().min(1).max(200),
  options: z.array(z.string().min(1)).length(4),
  correct_index: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
});

export const QuestionsFile = z.object({
  questions: z.array(Question).min(1),
});

export type Section = z.infer<typeof Section>;
export type Question = z.infer<typeof Question>;
export type SectionsFile = z.infer<typeof SectionsFile>;
export type QuestionsFile = z.infer<typeof QuestionsFile>;
