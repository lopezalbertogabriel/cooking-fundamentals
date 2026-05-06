import { content, type HashedQuizItem } from "@/src/shared/content";
import { supabase } from "@/src/shared/db/supabase";

import { applyAttempt, type MasteryFields } from "./mastery";
import { uuidv4 } from "./uuid";

// Submit a single quiz attempt. Idempotent: the client generates an
// attempt_id once; retries on network failure hit the composite-PK
// upsert and are silent no-ops, never double-counting mastery.
//
// For each concept the item reinforces (primary + secondary):
//   1. Insert review_log row(s)
//   2. Read the user's current state for that concept
//   3. Read review_log to compute "most-recent attempt per quiz_item"
//      for this concept; count those that are correct + the distinct
//      sessions they span. The new mastery rule (A.5 round 2) requires
//      distinct items, not just consecutive correct attempts.
//   4. Apply the rule and upsert user_concept_state
//
// Concepts are processed in parallel (different rows, no contention).

export type SubmitInput = {
  item: HashedQuizItem;
  correct: boolean;
  responseMs: number;
  sessionId: string;
  /** Override clock for tests. */
  now?: () => Date;
};

export type PerConceptResult = {
  conceptId: string;
  state: MasteryFields;
  newlyMastered: boolean;
};

export type SubmitResult = {
  attemptId: string;
  perConcept: PerConceptResult[];
};

export async function submitAttempt(input: SubmitInput): Promise<SubmitResult> {
  const { item, correct, responseMs, sessionId } = input;
  const submittedAt = (input.now ?? (() => new Date()))().toISOString();
  const conceptIds = [item.primary_concept_id, ...item.secondary_concept_ids];
  const attemptId = uuidv4();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("submitAttempt: no authed user");

  // 1. Insert review_log rows (one per concept reinforced). Idempotent
  //    upsert via composite PK (attempt_id, concept_id).
  const reviewRows = conceptIds.map((conceptId) => ({
    attempt_id: attemptId,
    concept_id: conceptId,
    user_id: user.id,
    quiz_item_id: item.id,
    content_version_hash: item.version_hash,
    correct,
    response_ms: responseMs,
    session_id: sessionId,
    submitted_at: submittedAt,
  }));
  const { error: insertErr } = await supabase
    .from("review_log")
    .upsert(reviewRows, { onConflict: "attempt_id,concept_id", ignoreDuplicates: true });
  if (insertErr) throw insertErr;

  // 2. Per-concept: prior state + most-recent-per-item snapshot →
  //    apply rule → upsert.
  const perConcept = await Promise.all(
    conceptIds.map(async (conceptId) => {
      const { data: prior, error: readErr } = await supabase
        .from("user_concept_state")
        .select("correct_streak,total_seen,total_correct,last_seen_at,mastered_at,needs_review")
        .eq("user_id", user.id)
        .eq("concept_id", conceptId)
        .maybeSingle<MasteryFields>();
      if (readErr) throw readErr;

      // Pull every review_log row for (user, concept), newest first,
      // then take the most-recent attempt per quiz_item. The mastery
      // rule needs to know how many *distinct* items the user has
      // gotten right (where "right" = most-recent attempt is correct).
      const { data: rows, error: rowsErr } = await supabase
        .from("review_log")
        .select("quiz_item_id,correct,session_id,submitted_at")
        .eq("user_id", user.id)
        .eq("concept_id", conceptId)
        .order("submitted_at", { ascending: false });
      if (rowsErr) throw rowsErr;

      type ReviewRow = {
        quiz_item_id: string;
        correct: boolean;
        session_id: string;
        submitted_at: string;
      };
      const mostRecent = new Map<string, { correct: boolean; session_id: string }>();
      for (const row of (rows ?? []) as ReviewRow[]) {
        if (!mostRecent.has(row.quiz_item_id)) {
          mostRecent.set(row.quiz_item_id, {
            correct: row.correct,
            session_id: row.session_id,
          });
        }
      }
      const correctSnapshots = Array.from(mostRecent.values()).filter((s) => s.correct);
      const distinctCorrectItems = correctSnapshots.length;
      const distinctSessionsForCorrectItems = new Set(
        correctSnapshots.map((s) => s.session_id),
      ).size;

      // Total items the bundle has for this concept (primary or
      // secondary). Used to clamp the mastery target on sparse content.
      const totalItemsForConcept = content.quizItemsForConcept(conceptId).length;

      const next = applyAttempt(prior, {
        correct,
        submittedAt,
        distinctCorrectItems,
        distinctSessionsForCorrectItems,
        totalItemsForConcept,
      });

      const newlyMastered = next.mastered_at !== null && prior?.mastered_at == null;

      const { error: upsertErr } = await supabase.from("user_concept_state").upsert(
        { user_id: user.id, concept_id: conceptId, ...next },
        { onConflict: "user_id,concept_id" },
      );
      if (upsertErr) throw upsertErr;

      return { conceptId, state: next, newlyMastered };
    }),
  );

  return { attemptId, perConcept };
}
