---
title: Milestone A — "Does the loop feel right?"
type: plan
status: active
date: 2026-05-03
origin: docs/plans/2026-04-24-feat-cooking-fundamentals-app-v1-plan.md
---

# Milestone A — "Does the loop feel right?"

Active target. The full v1 plan still stands; Milestone A is a scoped
*subset* aimed at validating the core loop as cheaply as possible
before investing in monetization, polish, and full content.

## The bar

A friend looks over your shoulder (or installs Expo Go) and taps
through:

1. Sign in with email magic link.
2. Open one lesson, swipe through theory cards.
3. Answer the quiz (MCQ only).
4. See a "concept mastered" reward on the completion screen.
5. Replay or pick another lesson; see progress accumulate on home.

That's the entire surface. If the loop *feels* right at this bar, push
to Milestone B. If it feels off, fix the loop before adding anything.

**Note 2026-05-06:** the original bar included a skill claim + journal
step (claim a skill with rating + note, see it in a list). After
shipping the loop end-to-end, that mechanic felt bolt-on rather than
core. Dropped from Milestone A; replaced as a v2 idea by a much
lighter "past-lessons index with 'tried IRL' markers" entry in the
main plan's Future Considerations.

## In scope (the cut path through the main plan)

- **Phase 1, subset:** PRs 3 (UI primitives), 4 (Supabase client), 5
  (email magic-link sign-in). Skip PRs 6–12 and the device-install
  exit milestone.
- **Phase 2, minimum:** content schema (Zod) + `version-hash` + one
  hardcoded lesson with ~8–10 quiz items in MDX/JSON. Skip the EAS
  Update integration; bundle is in-repo only.
- **Phase 3, partial:** lesson player, MCQ component, mastery rule
  (4-correct-across-2-sessions), idempotent quiz submit, ReviewLog
  table. **Skip** image-ID, image A/B, tap-to-order, decay sweep,
  PostHog analytics, content-version-hash logged on every row (those
  return on the road to B).
- **~~Phase 4, minimum~~ — dropped 2026-05-06.** Originally
  scoped: `skill` + `skill_requirement` + `skill_claim` tables;
  claim-from-button flow; journal list. After playing the loop, the
  mechanic felt bolt-on. v2 replacement (lighter, lesson-level
  "tried IRL" toggle) is parked in the main plan's Future
  Considerations.

## Out of scope for A (returns on the road to B)

- Apple + Google sign-in (PR 6)
- EAS Build / Submit / Update (PRs 7, 8) — sim only
- Sentry, PostHog, OneSignal (PRs 9, 10, 11)
- CI / quality gates (PR 12)
- Streak, shield, XP, level, milestone animations (Phase 5)
- Monetization, paywall, RevenueCat (Phase 6)
- Onboarding value-quiz, push-permission flow, accessibility pass
  (Phase 7)
- Full 30-lesson syllabus (Phase 8 — for A we only need one lesson)

## Sequence

| Step | Source | Effort | Status |
|---|---|---|---|
| 1. PR 3 — UI primitives + theme | `2026-04-24-phase-1-prs.md` | 3–4 h | ✅ shipped |
| 2. PR 4 — Supabase client + env | `2026-04-24-phase-1-prs.md` | 2–3 h | ✅ shipped |
| 3. PR 5 — email magic-link sign-in | `2026-04-24-phase-1-prs.md` | 3–4 h | ✅ shipped |
| 4. Phase 2-min: content schema + 1 lesson | new PR | 6–10 h | ✅ shipped |
| 5a. Phase 3-min foundation: review_log + user_concept_state + submit | new PR | 4–6 h | ✅ shipped |
| 5b. Phase 3-min UI: lesson player + MCQ component | new PR | 12–18 h | ✅ shipped |
| 5c. Phase 3-min planner: session item selection + mastery integration | new PR | 10–14 h | ✅ shipped (slim — full planner deferred to Milestone B) |
| 6. Phase 4-min: skill claim + journal | new PR | 4–6 h | ❌ dropped from Milestone A 2026-05-06 — felt bolt-on after the core loop was tested. Replaced as a v2 idea by "Past-lessons index with 'tried IRL' markers" in main plan Future Considerations |
| 7. **Milestone A demo** — capture a sim screen-recording | — | 1 h | next |

Total: ~50–70 h. At 15–20 h/week part-time that's roughly 3–4 weeks.

## Success and exit signals

- **Success:** at least one friend says some version of "yeah, I'd
  use this." Quiz felt fair, mastery felt earned, replay-after-
  mastered-filter felt right, theory cards weren't too dense or too
  thin. → continue to Milestone B per main plan.
- **Failure / muddled:** users fail quizzes for the wrong reasons, or
  theory cards feel either too long or too thin, or mastery flips
  without weight, or the dependency-graph unlock model doesn't read.
  → fix the loop *before* adding anything else. Don't paper over it
  with gamification.

## After A

Continue toward **Milestone B** — friend uses on their phone for a
week. That's PRs 6–7 + full Phase 4 + Phase 5 + Sentry + PostHog +
one full chapter (5 lessons). See main plan Phases 5–7 for the
detailed bar. Estimated ~50–60 h on top of A.

After B retains, complete the path to **C** (the main plan's
friends-beta milestone) on the original phase sequence.

## References

- Main plan: `docs/plans/2026-04-24-feat-cooking-fundamentals-app-v1-plan.md`
- Phase 1 PR breakdown: `docs/plans/2026-04-24-phase-1-prs.md`
- Origin brainstorm: `docs/brainstorms/2026-04-24-cooking-fundamentals-app-brainstorm.md`
