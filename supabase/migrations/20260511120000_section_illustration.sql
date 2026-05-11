-- v1.1 — add an optional illustration asset key per section.
--
-- The mobile bundle maps illustration keys → bundled PNGs in a static
-- require() registry (see apps/mobile/assets/illustrations/registry.ts).
-- The DB only stores the key; URIs are never persisted.
--
-- Nullable + no backfill: existing sections without an illustration
-- render a placeholder fallback at runtime. Content authors fill the
-- field in via YAML re-seed as illustrations are sourced.

alter table public.sections
  add column illustration text;
