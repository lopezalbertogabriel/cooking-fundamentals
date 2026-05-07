// Loads service-role credentials for the seed script. Reads
// `<repo-root>/.env.local` (gitignored). Exits 2 with a clear message
// if anything's missing — never silently falls through to an anonymous
// client.
//
// We point dotenv at `.env.local` explicitly because the default
// (`.env`) is the wrong convention for keys like the service-role
// secret. `.env.local` is the gitignored override file used across
// this repo.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { config as loadEnv } from "dotenv";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(SCRIPT_DIR, "../..");
loadEnv({ path: `${ROOT}/.env.local` });

function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`✖ missing env: ${name}`);
    console.error(`  add it to .env.local at the repo root`);
    process.exit(2);
  }
  return v;
}

export const env = {
  url: required("SUPABASE_URL"),
  serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
};
