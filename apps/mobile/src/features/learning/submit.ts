import type { HashedQuizItem } from "@/src/shared/content";
import { supabase } from "@/src/shared/db/supabase";

import {
  applyAttempt,
  DEFAULT_MASTERY_PARAMS,
  type MasteryFields,
} from "./mastery";
import { uuidv4 } from "./uuid";

// Submit a single quiz attempt. Idempotent: the client generates an
// attempt_id once; retries on network failure hit the composite-PK
// upsert and are silent no-ops, never double-counting mastery.
//
// For each concept the item reinforces (primary + secondary):
//   1. Insert review_log row
//   2. Read the user's current state for that concept
//   3. Count distinct sessions in the most recent `streakTarget` correct
//      rows (after this insert), so the mastery rule can decide whether
//      the streak spans enough sessions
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

  // 2. Per-concept: read prior state, count recent distinct sessions,
  //    apply rule, upsert. Parallelised across concepts.
  const perConcept = await Promise.all(
    conceptIds.map(async (conceptId) => {
      const { data: prior, error: readErr } = await supabase
        .from("user_concept_state")
        .select("correct_streak,total_seen,total_correct,last_seen_at,mastered_at,needs_review")
        .eq("user_id", user.id)
        .eq("concept_id", conceptId)
        .maybeSingle<MasteryFields>();
      if (readErr) throw readErr;

      // Distinct-session count only matters when correct=true — wrong
      // answers reset the streak unconditionally, so we skip the query.
      let distinctSessions = 0;
      if (correct) {
        const { data: recent, error: recentErr } = await supabase
          .from("review_log")
          .select("session_id")
          .eq("user_id", user.id)
          .eq("concept_id", conceptId)
          .eq("correct", true)
          .order("submitted_at", { ascending: false })
          .limit(DEFAULT_MASTERY_PARAMS.streakTarget);
        if (recentErr) throw recentErr;
        distinctSessions = new Set(
          (recent ?? []).map((r: { session_id: string }) => r.session_id),
        ).size;
      }

      const next = applyAttempt(prior, {
        correct,
        submittedAt,
        distinctSessionsInRecentStreak: distinctSessions,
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
