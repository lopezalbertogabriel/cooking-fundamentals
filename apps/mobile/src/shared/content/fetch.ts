// Typed Supabase queries for the curriculum content. RLS allows any
// authenticated user to read sections / questions / curriculum_meta;
// writes are service-role-only via the seed script.
//
// fetchContentMeta() is a cheap one-row query used by the boot
// sequence's "did anything change?" check before pulling the full
// payload. fetchSections + fetchQuestions are run in parallel only
// when the meta hash differs from what's cached.

import { supabase } from "@/src/shared/db/supabase";

import type { Question, QuestionIndex, Section } from "./types";

export async function fetchContentMeta(): Promise<{ contentHash: string }> {
  const { data, error } = await supabase
    .from("curriculum_meta")
    .select("content_hash")
    .single();
  if (error) throw new Error(`fetchContentMeta: ${error.message}`);
  return { contentHash: data.content_hash };
}

export async function fetchSections(): Promise<Section[]> {
  const { data, error } = await supabase
    .from("sections")
    .select("id, ordinal, branch, title, body_blocks, nodes, sources, illustration")
    .order("ordinal", { ascending: true });
  if (error) throw new Error(`fetchSections: ${error.message}`);
  return (data ?? []) as Section[];
}

export async function fetchQuestions(): Promise<Question[]> {
  const { data, error } = await supabase
    .from("questions")
    .select(
      "id, section_id, type, cognitive_level, stem, options, correct_index, explanation",
    );
  if (error) throw new Error(`fetchQuestions: ${error.message}`);
  return (data ?? []) as Question[];
}

// Build the (section_id × level) → Question[] index once, at fetch
// time. The runtime selection path looks up "3 questions for section
// X at level N" thousands of times per session — make it O(1).
export function indexQuestions(questions: Question[]): QuestionIndex {
  const index: QuestionIndex = new Map();
  for (const q of questions) {
    let bySection = index.get(q.section_id);
    if (!bySection) {
      bySection = new Map();
      index.set(q.section_id, bySection);
    }
    const list = bySection.get(q.cognitive_level) ?? [];
    list.push(q);
    bySection.set(q.cognitive_level, list);
  }
  return index;
}
