// Loads service-role credentials for the seed script. Reads `.env.local`
// (gitignored). Exits 2 with a clear message if anything's missing —
// never silently falls through to anonymous client.

import "dotenv/config";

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
