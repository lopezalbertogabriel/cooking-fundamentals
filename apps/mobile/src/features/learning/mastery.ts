// Pure mastery rule. Takes prior state + an attempt outcome → next state.
// Lives in TypeScript (not a DB trigger) so it's easy to test, evolve,
// and run client-side for instant UI feedback.
//
// Rule (Milestone A):
//   Mastery = `streakTarget` consecutive correct answers across at least
//   `sessionsTarget` distinct sessions. The "across sessions" condition
//   prevents mastery from a single lucky streak — overnight consolidation
//   is what spaced-repetition research treats as the real signal.
//
// A wrong answer resets correct_streak to 0 and clears mastered_at.
// total_seen / total_correct are monotonic counters for analytics.

export type MasteryFields = {
  correct_streak: number;
  total_seen: number;
  total_correct: number;
  last_seen_at: string | null;
  mastered_at: string | null;
  needs_review: boolean;
};

export type MasteryParams = {
  /** consecutive correct answers required to mark mastery */
  streakTarget: number;
  /** distinct sessions the streak must span */
  sessionsTarget: number;
};

export const DEFAULT_MASTERY_PARAMS: MasteryParams = {
  streakTarget: 4,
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
   * Distinct session_ids among the most recent `streakTarget` correct
   * rows for this concept (after THIS attempt is logged). The caller
   * provides this from a query against review_log; pure-function design
   * keeps the rule trivially testable.
   */
  distinctSessionsInRecentStreak: number;
  params?: MasteryParams;
};

export function applyAttempt(
  prev: MasteryFields | null,
  args: ApplyAttemptArgs,
): MasteryFields {
  const params = args.params ?? DEFAULT_MASTERY_PARAMS;
  const start = prev ?? INITIAL_MASTERY;

  if (args.correct) {
    const correct_streak = start.correct_streak + 1;
    const meets_threshold =
      correct_streak >= params.streakTarget &&
      args.distinctSessionsInRecentStreak >= params.sessionsTarget;
    // mastered_at is the historical "first time crossed" marker. Once
    // set it doesn't update on subsequent qualifying answers — decay
    // uses last_seen_at as the freshness signal, not mastered_at.
    const mastered_at =
      start.mastered_at ?? (meets_threshold ? args.submittedAt : null);
    return {
      correct_streak,
      total_seen: start.total_seen + 1,
      total_correct: start.total_correct + 1,
      last_seen_at: args.submittedAt,
      mastered_at,
      // A successful review on a previously-decayed concept clears the
      // decay flag, even if the streak hasn't reached threshold yet on
      // the current run — the user is actively reviewing.
      needs_review: false,
    };
  }

  // Wrong answer: reset streak, clear mastery, also clear needs_review
  // (the user is back in active learning for this concept, not in decay).
  return {
    correct_streak: 0,
    total_seen: start.total_seen + 1,
    total_correct: start.total_correct,
    last_seen_at: args.submittedAt,
    mastered_at: null,
    needs_review: false,
  };
}
