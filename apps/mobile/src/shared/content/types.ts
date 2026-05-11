// Runtime types for the curriculum content. Mirror the DB shape from
// supabase/migrations/20260508120000_redesign_schema.sql.
//
// The seed-script Zod schemas (scripts/seed/schema.ts) define authoring
// shapes. These types describe what the mobile app fetches at runtime —
// stricter (no defaults / optional fields the seed script fills in) and
// section_id is required on every question.

// Full Bloom-style ladder, L1-L5. The section's `nodes` array decides
// which levels the engine actually surfaces; questions at unused
// levels stay dormant. Authors can stage harder questions ahead of
// where their section currently teaches.
export type CognitiveLevel = 1 | 2 | 3 | 4 | 5;

export type BodyBlock = {
  title: string;
  body: string;
};

// section.nodes shape — the author-declared sequence walked by the engine.
// Index 0 is always theory; subsequent entries are practice nodes.
export type TheoryNode = { kind: "theory" };
export type PracticeNode = { kind: "practice"; level: CognitiveLevel };
export type SectionNode = TheoryNode | PracticeNode;

export type Section = {
  id: string;                  // s_<...>
  ordinal: number;
  branch: string | null;       // "salt" / "fat" / "acid" / "heat" — UI metadata
  title: string;
  body_blocks: BodyBlock[];
  nodes: SectionNode[];
  sources: string[];
  illustration: string | null; // asset key into the mobile illustration registry; null → placeholder fallback
};

export type Question = {
  id: string;                  // q_<...>
  section_id: string;
  type: "mcq";
  cognitive_level: CognitiveLevel;
  stem: string;
  options: [string, string, string, string];
  correct_index: 0 | 1 | 2 | 3;
  explanation: string;
};

// Index built once at fetch time so the runtime hot-path
// (give me 3 questions for section X at level N) is O(1) lookup.
export type QuestionIndex = Map<string, Map<CognitiveLevel, Question[]>>;
