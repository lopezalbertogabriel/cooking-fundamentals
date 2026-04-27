# Cooking Fundamentals App — Brainstorm

- **Date:** 2026-04-24
- **Status:** Brainstorm
- **Author:** Alberto (with AI assistance)

## What We're Building

A native mobile app (iOS + Android) that teaches cooking fundamentals — the
science and technique behind salt, fat, acid, heat, and the core methods that
apply them. Positioned as **Duolingo for cooking**, not a recipe app. The goal:
help users become independent in the kitchen by mastering first principles
rather than collecting recipes.

Two linked loops:

1. **Daily learning loop** — ~5 minute theory lesson + quick quiz. Drives
   streaks, XP, and levels.
2. **Skill journal loop** — after cooking IRL, the user logs a skill
   (e.g. "sautéed onions") with a self-rating and reflection note. Over time
   this becomes a personal cooking journal.

Completing a theory lesson unlocks the *right* to claim the related skills, so
learning and practice reinforce each other.

Content is organized as a **core branch** — always available, everyone starts
here — plus future **side branches** (vegetarian, vegan, Italian, desserts…)
that unlock after the user passes an XP threshold in core.

## Why This Approach

- **Fills a real gap.** Most cooking apps are recipe collections. Few teach
  principles so users can cook without a recipe.
- **Daily-habit mechanics are proven.** Duolingo-style rhythm works well for
  skill acquisition; cooking benefits from spaced repetition and deliberate
  practice.
- **Journal compounds long-term value.** After months of use, the skill log
  becomes a personal record users don't want to lose — retention moat.
- **Branches personalize without fragmenting.** Core-first guarantees
  fundamentals for everyone; branches prevent churn from irrelevant content.
- **Content scales with LLM assist.** Alberto writes outlines and
  voice-critical lessons; LLM drafts quiz variations, examples, polish. Feasible
  for a solo project aiming for public release.

## Key Decisions

- **Platform:** Native mobile (iOS + Android).
- **Audience:** Friends-first testing, public release is the long-term goal.
- **Core loop:** Read short theory lesson → quick quiz → XP/streak reward.
- **Theory ↔ skills:** Theory completion gates the user's ability to claim
  related skills.
- **Skill proof:** Self-rating (e.g. 1–5) plus optional reflection note. No
  photo requirement in v1.
- **Gamification level:** Medium — streaks + XP + levels + skill tree. **In
  scope for v1.**
- **Content structure:** Core branch (always open) + future side branches
  (unlock after XP threshold in core).
- **Content source:** Hybrid — Alberto authors outlines and voice;
  LLM assists with quiz variations, examples, edits. Alberto curates
  everything.
- **V1 scope:** Core branch only (~20–30 lessons), streak + XP + levels,
  skill journal with ratings and notes. No side branches yet.

## Resolved Questions

- **Monetization:** Liven-style — free trial + paid subscription. Premium
  access unlocks full experience.
- **Accounts:** Required from day one. Enables cross-device sync, subscription
  management, and future social features.
- **Quiz-pass threshold:** Adaptive — the user keeps getting questions (new and
  spaced repetition) until they maintain 100% across a rolling recent window.
  Duolingo-style mastery model.
- **Streak policy:** Base rule — complete at least one quiz to keep the
  streak. Bonus — logging a cooked skill that day earns a *streak shield* that
  protects against one missed day. Rewards IRL practice, not just in-app grind.

## Open Questions

- **Skill-tree UI.** Simple chapter list vs. actual branching-tree visual? Real
  scope impact — deferred to planning.
- **Core syllabus.** "20–30 lessons" is an estimate. Need to draft the core
  syllabus to confirm MVP is shippable and not bloated. Handled during content
  planning.
- **Post-v1 branch priority.** Which branches ship first after v1 — vegetarian,
  Italian, desserts, something else? Deferred until v1 is validated with
  friends.

## Next Steps

Run `/ce:plan` to turn this brainstorm into an implementation plan (tech stack,
architecture, content pipeline, milestones).
