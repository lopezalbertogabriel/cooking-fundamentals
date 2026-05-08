// review_log writer for practice + cross_branch attempts. One row per
// answered question. Idempotent via the composite primary key
// (attempt_id, question_id) — replaying the same write is harmless.
//
// Fire-and-forget by design. Failures shouldn't block the UI; the row
// is recoverable on a later attempt and the path advance has its own
// outbox for the more important "where am I?" state. We log the
// failure but don't surface it.

import { supabase } from "@/src/shared/db/supabase";
import type { Question } from "@/src/shared/content/types";

export type SubmitAttemptInput = {
  attemptId: string;          // one per practice/cross_branch batch
  question: Question;
  sectionId: string | null;   // null on cross_branch (not scoped to one section)
  correct: boolean;
  responseMs?: number;
  sessionId?: string;
};

export async function submitAttempt(input: SubmitAttemptInput): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) {
    // Should never happen — submit is only called from gated screens.
    if (__DEV__) console.warn("[submit] no user; dropping attempt");
    return;
  }

  const { error } = await supabase.from("review_log").insert({
    attempt_id: input.attemptId,
    question_id: input.question.id,
    user_id: userId,
    section_id: input.sectionId,
    cognitive_level: input.question.cognitive_level,
    correct: input.correct,
    response_ms: input.responseMs ?? null,
    session_id: input.sessionId ?? null,
  });

  // Composite-PK conflicts are an idempotent no-op (already logged).
  // Postgres returns 23505 for unique violation; supabase-js surfaces
  // it as { code: "23505" } in error.code. Treat as success.
  if (error && error.code !== "23505") {
    if (__DEV__) console.warn(`[submit] review_log insert failed: ${error.message}`);
  }
}
