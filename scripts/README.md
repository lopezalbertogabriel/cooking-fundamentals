# scripts/

Repo-level scripts.

## `validate-content.ts`

Validates every JSON file in `apps/mobile/src/shared/content/branches/`
against the same Zod schemas the app uses at runtime — first per-file
(BranchFileSchema), then the merged bundle (ContentBundleSchema), with
duplicate-id, cross-reference, and lesson-dependency-cycle checks.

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
