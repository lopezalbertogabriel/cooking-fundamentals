# scripts/

Repo-level scripts.

## `validate-content.ts`

Validates `apps/mobile/src/shared/content/data.json` against the same
Zod schema the app uses at runtime, plus the same cross-reference
checks (every concept_id referenced in a lesson or quiz item must
exist in the bundle's concepts list).

Run from repo root:

```bash
pnpm validate
```

Exits 1 with a path-formatted error list on failure, 0 on success.
Use it as a fast pre-commit check after pasting AI-generated content,
before opening the app to test.

## Future

A `build-content-bundle.ts` (split source files → single bundle) and
deterministic `version-hash.ts` move here when the content folder
structure splits up post-Milestone-A.
