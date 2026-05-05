# content/

**Authoring and planning surface.** Lives at repo root, sibling to
`apps/`, `supabase/`, and `docs/`.

## What goes here

- Long-form curriculum planning docs (e.g. `cooking_fundamentals_curriculum_map.md`)
- Source notes / drafts before they're processed into JSON
- ChatGPT outputs you're triaging before merging into the bundle
- Reference materials, voice guides, anything human-readable that
  shapes content but isn't shipped to the app

## Where the *shipped* content lives

`apps/mobile/src/shared/content/branches/<branch>.json` — one file per
branch, each matching `BranchFileSchema` (see `schema.ts`). The app
loads every branch file at startup, validates per-file + globally,
and merges them into the runtime bundle.

The authoring workflow:

1. Plan / draft here in `content/` (this directory).
2. Generate JSON via the prompt in `docs/content-authoring.md`.
3. Save to `apps/mobile/src/shared/content/branches/<branch>.json`.
4. `pnpm validate` from repo root.
5. Reload Expo Go, play through, commit.

The two locations stay separate by design — the planning surface can
sprawl with notes; the shipped bundle stays disciplined to the schema.
