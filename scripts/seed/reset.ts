// Destructive reset helper for `pnpm reseed`. Wipes:
//   - all user progress (review_log, user_section_state, user_path_state)
//   - all content (questions, sections)
//   - resets curriculum_meta.content_hash so clients re-fetch
//
// Order respects FKs:
//   1. review_log (FK to questions + sections, no cascade)
//   2. user_section_state (FK to sections — cascade exists but explicit
//      is clearer in logs)
//   3. user_path_state (no content FKs but tied to current_node_id
//      which may reference deleted sections)
//   4. questions (FK to sections — cascade exists)
//   5. sections
//
// auth.users is NOT touched — user accounts persist; only their
// curriculum progress resets. Reseed then re-bootstraps each user
// at the new first node on next app launch.

import { db } from "./upsert.js";

export async function resetEverything(): Promise<void> {
  process.stderr.write("⚠ Reset mode: wiping all content + user progress\n");

  await deleteAll("review_log", "attempt_id");
  await deleteAll("user_section_state", "user_id");
  await deleteAll("user_path_state", "user_id");
  await deleteAll("questions", "id");
  await deleteAll("sections", "id");

  // Reset the cache-busting hash so the mobile app refetches on next
  // launch. Empty string differs from any real content_hash value.
  const { error } = await db
    .from("curriculum_meta")
    .update({ content_hash: "" })
    .eq("id", 1);
  if (error) throw new Error(`curriculum_meta reset: ${error.message}`);

  process.stderr.write("✓ reset complete\n\n");
}

// Supabase requires a filter on .delete() — there's no "delete all"
// shortcut. Using `not(<pk>, "is", null)` matches every row since
// primary keys are NOT NULL by definition.
async function deleteAll(table: string, pkColumn: string): Promise<void> {
  const { error, count } = await db
    .from(table)
    .delete({ count: "exact" })
    .not(pkColumn, "is", null);
  if (error) throw new Error(`reset ${table}: ${error.message}`);
  process.stderr.write(`→ wiped ${count ?? "?"} ${table} row(s)\n`);
}
