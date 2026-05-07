// Drift detection: rows that exist in DB but aren't in the YAML source.
//
// Surface as warnings — never auto-delete. Drift usually means a draft
// renamed an id and the old row still has user-state references
// (review_log.question_id, user_section_state.section_id). Resolution
// is a human decision: drop manually via Studio, or restore the id.

import { db } from "./upsert.js";

export type Drift = {
  orphanSections: string[];
  orphanQuestions: string[];
};

export async function detectDrift(yamlIds: {
  sections: string[];
  questions: string[];
}): Promise<Drift> {
  const [{ data: dbSections }, { data: dbQuestions }] = await Promise.all([
    db.from("sections").select("id"),
    db.from("questions").select("id"),
  ]);

  const yamlSectionIds = new Set(yamlIds.sections);
  const yamlQuestionIds = new Set(yamlIds.questions);

  return {
    orphanSections: (dbSections ?? [])
      .map((r) => r.id as string)
      .filter((id) => !yamlSectionIds.has(id)),
    orphanQuestions: (dbQuestions ?? [])
      .map((r) => r.id as string)
      .filter((id) => !yamlQuestionIds.has(id)),
  };
}

export function reportDrift(drift: Drift): void {
  if (drift.orphanSections.length === 0 && drift.orphanQuestions.length === 0) {
    return;
  }
  process.stderr.write(
    "\nDRIFT: rows in DB not present in YAML (manual cleanup needed)\n",
  );
  for (const id of drift.orphanSections) {
    process.stderr.write(`  sections.id=${id}\n`);
  }
  for (const id of drift.orphanQuestions) {
    process.stderr.write(`  questions.id=${id}\n`);
  }
  process.stderr.write(
    "Resolve: delete via Supabase Studio if intentional, or restore the id in YAML.\n",
  );
}
