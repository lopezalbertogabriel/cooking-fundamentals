// Entry point for `pnpm seed` (writes) and `pnpm validate` (no writes).
//
// Flow:
//   1. Read content/sections.yaml and content/questions.yaml
//   2. Validate (Zod + cross-refs + coverage)
//   3. If --validate-only flag, exit here
//   4. Upsert sections, questions, question_sections (scoped delete+insert)
//   5. Compute content hash, write to curriculum_meta
//   6. Detect + report drift (warnings, never auto-delete)
//
// Exit codes: 0 clean, 1 validation errors, 2 env/IO errors.

import { readdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parse } from "yaml";

import { contentHash } from "./hash.js";
import { reportIssues, validateAll } from "./validate.js";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(SCRIPT_DIR, "../..");
const CONTENT_DIR = `${ROOT}/content`;

const validateOnly = process.argv.includes("--validate-only");
const resetFirst = process.argv.includes("--reset");

// Walks content/**/*.yaml. Each file can use either shape:
//
//   sections: [...]                 # array form
//   questions: [...]
//
//   section: {...}                  # singular form (one section per file)
//   questions: [...]                #   — questions inherit section_id
//                                   #     from `section.id` unless they
//                                   #     declare their own.
//
// The mixed-form ergonomics: one file = one topic, no need to repeat
// `section_id` on every question authored alongside its section.
//
// Files removed from disk do NOT cause DB deletions — upserts only write
// rows present in the current YAML. Drift is reported as a warning.
async function loadAndMergeContent(): Promise<{
  sections: unknown[];
  questions: unknown[];
  fileCount: number;
}> {
  const entries = await readdir(CONTENT_DIR, { recursive: true, withFileTypes: true });
  const yamlFiles = entries
    .filter((e) => e.isFile() && /\.ya?ml$/i.test(e.name))
    .map((e) => `${e.parentPath}/${e.name}`);

  const sections: unknown[] = [];
  const questions: unknown[] = [];

  for (const path of yamlFiles) {
    const raw = await readFile(path, "utf8");
    const parsed = parse(raw) as
      | {
          section?: unknown;
          sections?: unknown[];
          question?: unknown;
          questions?: unknown[];
        }
      | null;
    if (!parsed || typeof parsed !== "object") continue;

    // Sections: accept both array and singular forms.
    if (Array.isArray(parsed.sections)) sections.push(...parsed.sections);
    if (parsed.section && typeof parsed.section === "object") {
      sections.push(parsed.section);
    }

    // Auto-stamp section_id on questions co-located with a singular
    // `section:` block, unless the question already specifies one.
    const inferredSectionId =
      parsed.section && typeof parsed.section === "object"
        ? (parsed.section as { id?: unknown }).id
        : undefined;
    const stampSectionId =
      typeof inferredSectionId === "string" ? inferredSectionId : null;

    const fileQuestions: unknown[] = [];
    if (Array.isArray(parsed.questions)) fileQuestions.push(...parsed.questions);
    if (parsed.question && typeof parsed.question === "object") {
      fileQuestions.push(parsed.question);
    }
    for (const q of fileQuestions) {
      if (q && typeof q === "object" && stampSectionId !== null) {
        const qObj = q as { section_id?: unknown };
        if (typeof qObj.section_id !== "string") {
          qObj.section_id = stampSectionId;
        }
      }
      questions.push(q);
    }
  }

  return { sections, questions, fileCount: yamlFiles.length };
}

async function main(): Promise<void> {
  let merged: { sections: unknown[]; questions: unknown[]; fileCount: number };
  try {
    merged = await loadAndMergeContent();
  } catch (err) {
    console.error(`✖ couldn't read YAML: ${err instanceof Error ? err.message : err}`);
    process.exit(2);
  }

  process.stderr.write(
    `→ loaded ${merged.fileCount} YAML file(s) — ${merged.sections.length} section(s), ${merged.questions.length} question(s)\n`,
  );

  const { issues, content } = validateAll({
    sections: { sections: merged.sections },
    questions: { questions: merged.questions },
  });

  if (issues.length > 0) {
    const { errorCount } = reportIssues(issues);
    if (errorCount > 0) process.exit(1);
  } else {
    process.stderr.write("✓ validation clean\n");
  }

  if (validateOnly || !content) {
    if (!content) process.exit(1);
    return;
  }

  // Lazy-import the writer modules so `pnpm validate` runs without a
  // service-role key in scope. upsert.ts pulls in env.ts which exits
  // on missing SUPABASE_* vars — fine for `pnpm seed`, fatal for CI.
  const { upsertSections, upsertQuestions, writeContentHash } =
    await import("./upsert.js");
  const { detectDrift, reportDrift } = await import("./drift.js");

  const { sections, questions } = content;

  if (resetFirst) {
    const { resetEverything } = await import("./reset.js");
    await resetEverything();
  }

  process.stderr.write(`→ upserting ${sections.length} section(s)\n`);
  await upsertSections(sections);

  process.stderr.write(`→ upserting ${questions.length} question(s)\n`);
  await upsertQuestions(questions);

  const hash = contentHash(sections, questions);
  process.stderr.write(`→ writing content hash ${hash} to curriculum_meta\n`);
  await writeContentHash(hash);

  process.stderr.write(`→ checking for drift\n`);
  const drift = await detectDrift({
    sections: sections.map((s) => s.id),
    questions: questions.map((q) => q.id),
  });
  reportDrift(drift);

  process.stderr.write(`\n✓ seed complete\n`);
}

main().catch((err) => {
  console.error(`✖ ${err instanceof Error ? err.message : err}`);
  process.exit(2);
});
