# Cooking Fundamentals

Mobile app teaching cooking fundamentals — Duolingo-style daily lessons + a
mastery-gated skill journal. iOS + Android. Solo project, paid subscription
on public release.

Status: **Phase 1 — Foundation.** No app yet; this is the empty repo.

## Layout

```
apps/         App packages (apps/mobile/ added in PR 2)
content/      Lessons, concepts, quiz items, skills (added in Phase 2)
supabase/     Migrations + Edge Functions (added in PR 4)
scripts/      Repo-level scripts: content build, validate, version-hash
docs/
  brainstorms/  Origin brainstorm
  plans/        Main plan + per-phase PR plans
```

## Prerequisites

- Node `>=22` — see `.nvmrc`. (`nvm install 22 && nvm use`)
- pnpm — pinned via `packageManager` in `package.json` (`corepack enable` if
  needed; corepack will fetch the right pnpm version automatically).
- Git.

## Getting started

```bash
pnpm install
```

That's all that works in PR 1. The Expo app comes in PR 2.

## Where to look

- **Main plan:** `docs/plans/2026-04-24-feat-cooking-fundamentals-app-v1-plan.md`
- **Phase 1 PR breakdown:** `docs/plans/2026-04-24-phase-1-prs.md`
- **Brainstorm (origin):**
  `docs/brainstorms/2026-04-24-cooking-fundamentals-app-brainstorm.md`
- **Project conventions for Claude Code agents:** `CLAUDE.md`
