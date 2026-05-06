// Pure mastery rule. Takes prior state + an attempt outcome → next state.
//
// Rule (A.5 round 2):
//   Mastery requires the user to have answered `distinctItemsTarget`
//   DIFFERENT quiz items correctly, where "correct" means the user's
//   most-recent attempt on each item was correct, and those attempts
//   span at least `sessionsTarget` distinct sessions.
//
//   This replaces the original "N correct in a row" rule, which was
//   tuned for content with 6–10 items per concept. With 1–2 items per
//   concept (current scale), repeating the same questions and getting
//   them right was being read as "memorisation" rather than mastery.
//   Forcing distinct-item variety addresses that directly.
//
// Graceful clamp: when a concept has fewer items than the target
// (current sparse-content reality), the effective target is clamped to
// the total items available — getting all of them correct is the
// strongest signal a sparse pool can give. The target rises naturally
// as content authors add more items per concept.
//
// A wrong answer on the *current* attempt still resets correct_streak
// to 0 (used purely for UI feedback) and clears mastered_at; the
// distinct-correct-items count itself comes from the caller's view of
// review_log most-recents, so it self-adjusts when an item flips.

export type MasteryFields = {
  correct_streak: number;
  total_seen: number;
  total_correct: number;
  last_seen_at: string | null;
  mastered_at: string | null;
  needs_review: boolean;
};

export type MasteryParams = {
  /** Distinct items the user must have correctly answered. */
  distinctItemsTarget: number;
  /** Distinct sessions those correct answers must span. */
  sessionsTarget: number;
};

export const DEFAULT_MASTERY_PARAMS: MasteryParams = {
  distinctItemsTarget: 4,
  sessionsTarget: 2,
};

export const INITIAL_MASTERY: MasteryFields = {
  correct_streak: 0,
  total_seen: 0,
  total_correct: 0,
  last_seen_at: null,
  mastered_at: null,
  needs_review: false,
};

export type ApplyAttemptArgs = {
  correct: boolean;
  submittedAt: string;
  /**
   * Distinct quiz_item_ids whose user's most-recent attempt was correct,
   * for this concept. Computed by the caller from review_log.
   */
  distinctCorrectItems: number;
  /**
   * Distinct session_ids spanned by those most-recent-correct items.
   */
  distinctSessionsForCorrectItems: number;
  /**
   * Total quiz items in the bundle that test this concept (primary or
   * secondary). The mastery target is clamped to this so sparse-content
   * concepts can still reach mastery by exhausting their item pool.
   */
  totalItemsForConcept: number;
  params?: MasteryParams;
};

export function applyAttempt(
  prev: MasteryFields | null,
  args: ApplyAttemptArgs,
): MasteryFields {
  const params = args.params ?? DEFAULT_MASTERY_PARAMS;
  const start = prev ?? INITIAL_MASTERY;

  // Clamp the threshold to whatever's achievable given content depth.
  // Always require at least 1 item correct (no free mastery).
  const effectiveItemTarget = Math.max(
    1,
    Math.min(params.distinctItemsTarget, args.totalItemsForConcept),
  );

  if (args.correct) {
    const correct_streak = start.correct_streak + 1;
    const meets_threshold =
      args.distinctCorrectItems >= effectiveItemTarget &&
      args.distinctSessionsForCorrectItems >= params.sessionsTarget;
    // mastered_at is the historical "first crossed" marker. Once set
    // it doesn't update on subsequent qualifying answers — decay uses
    // last_seen_at as the freshness signal, not mastered_at.
    const mastered_at =
      start.mastered_at ?? (meets_threshold ? args.submittedAt : null);
    return {
      correct_streak,
      total_seen: start.total_seen + 1,
      total_correct: start.total_correct + 1,
      last_seen_at: args.submittedAt,
      mastered_at,
      // A successful review on a previously-decayed concept clears the
      // decay flag, even if the threshold isn't met yet on the current
      // run — the user is actively reviewing.
      needs_review: false,
    };
  }

  // Wrong answer: reset streak (UI feedback), clear mastery, also
  // clear needs_review (the user is back in active learning, not in
  // decay). The distinct-correct-items count is recomputed by the
  // caller next time, so a wrong answer naturally drops that item out
  // of the correct-snapshot set.
  return {
    correct_streak: 0,
    total_seen: start.total_seen + 1,
    total_correct: start.total_correct,
    last_seen_at: args.submittedAt,
    mastered_at: null,
    needs_review: false,
  };
}
