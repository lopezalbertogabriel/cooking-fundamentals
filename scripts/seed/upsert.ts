// Idempotent upsert helpers. Each runs against the service-role client
// (bypasses RLS). Order of operations in index.ts respects FK dependency:
//   sections → questions → question_sections → curriculum_meta.
//
// On any write error we throw — index.ts treats failures as fatal but
// reruns are safe because every write is keyed on an immutable id.

import { createClient } from "@supabase/supabase-js";

import { env } from "./env.js";
import type { Question, Section } from "./schema.js";

export const db = createClient(env.url, env.serviceRoleKey, {
  auth: { persistSession: false },
});

export async function upsertSections(rows: Section[]): Promise<void> {
  const dbRows = rows.map((s) => ({
    id: s.id,
    ordinal: s.ordinal,
    branch: s.branch ?? null,
    title: s.title,
    body_blocks: s.body_blocks,
    nodes: s.nodes,
    sources: s.sources,
    illustration: s.illustration ?? null,
  }));
  const { error } = await db.from("sections").upsert(dbRows, { onConflict: "id" });
  if (error) throw new Error(`sections upsert: ${error.message}`);
}

export async function upsertQuestions(rows: Question[]): Promise<void> {
  const dbRows = rows.map((q) => ({
    id: q.id,
    section_id: q.section_id,
    type: "mcq",
    cognitive_level: q.cognitive_level,
    stem: q.stem,
    options: q.options,
    correct_index: q.correct_index,
    explanation: q.explanation,
  }));
  const { error } = await db.from("questions").upsert(dbRows, { onConflict: "id" });
  if (error) throw new Error(`questions upsert: ${error.message}`);
}

export async function writeContentHash(hash: string): Promise<void> {
  const { error } = await db
    .from("curriculum_meta")
    .upsert({ id: 1, content_hash: hash }, { onConflict: "id" });
  if (error) throw new Error(`curriculum_meta upsert: ${error.message}`);
}
