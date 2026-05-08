// Validation pass over the parsed YAML. Three layers:
//   1. Zod parse — per-file schema
//   2. Cross-file: every question.target_section_ids resolves to a section
//   3. Coverage: every (section_id, level) used in section.nodes has ≥1
//      question whose target_section_ids contains that section AND whose
//      cognitive_level matches that level
//
// All issues collected, then printed once. Hard floor — exit 1 on any
// error. Warnings (drift, etc.) are surfaced separately by the caller.

import { z } from "zod";

import {
  QuestionsFile,
  SectionsFile,
  type Question,
  type Section,
} from "./schema.js";

export type Issue = {
  file: string;
  path: string;
  message: string;
  level: "error" | "warn";
};

export type ValidatedContent = {
  sections: Section[];
  questions: Question[];
};

export function validateAll(raw: {
  sections: unknown;
  questions: unknown;
}): { issues: Issue[]; content: ValidatedContent | null } {
  const issues: Issue[] = [];

  const sectionsResult = SectionsFile.safeParse(raw.sections);
  if (!sectionsResult.success) {
    issues.push(...zodIssues("sections.yaml", sectionsResult.error));
  }

  const questionsResult = QuestionsFile.safeParse(raw.questions);
  if (!questionsResult.success) {
    issues.push(...zodIssues("questions.yaml", questionsResult.error));
  }

  if (!sectionsResult.success || !questionsResult.success) {
    return { issues, content: null };
  }

  const sections = sectionsResult.data.sections;
  const questions = questionsResult.data.questions;

  // Cross-ref: target_section_ids → existing section.
  const sectionIds = new Set(sections.map((s) => s.id));
  for (const q of questions) {
    for (const sid of q.target_section_ids) {
      if (!sectionIds.has(sid)) {
        issues.push({
          file: "questions.yaml",
          path: `${q.id}.target_section_ids`,
          message: `references unknown section ${sid}`,
          level: "error",
        });
      }
    }
  }

  // Coverage: every (section, level) used in nodes has ≥1 matching question.
  // Build a lookup once: Map<section_id, Map<level, count>>.
  const coverage = new Map<string, Map<number, number>>();
  for (const q of questions) {
    for (const sid of q.target_section_ids) {
      let bySection = coverage.get(sid);
      if (!bySection) {
        bySection = new Map();
        coverage.set(sid, bySection);
      }
      bySection.set(q.cognitive_level, (bySection.get(q.cognitive_level) ?? 0) + 1);
    }
  }

  for (const s of sections) {
    const bySection = coverage.get(s.id);
    for (const node of s.nodes) {
      if (node.kind !== "practice") continue;
      const count = bySection?.get(node.level) ?? 0;
      if (count < 1) {
        issues.push({
          file: "sections.yaml",
          path: `${s.id}.nodes`,
          message: `practice node at level ${node.level} has no matching question (need ≥1; aspirational ≥3)`,
          level: "error",
        });
      }
    }
  }

  // Ordinal uniqueness (Zod can't express it cross-row).
  const ordinalSeen = new Map<number, string>();
  for (const s of sections) {
    const prior = ordinalSeen.get(s.ordinal);
    if (prior) {
      issues.push({
        file: "sections.yaml",
        path: `${s.id}.ordinal`,
        message: `duplicate ordinal ${s.ordinal} (also used by ${prior})`,
        level: "error",
      });
    } else {
      ordinalSeen.set(s.ordinal, s.id);
    }
  }

  // Id uniqueness — relevant once content is split across multiple
  // YAML files (the seed script globs and merges, so the same id
  // appearing in two files would otherwise silently last-write-wins).
  detectDuplicateIds(sections, "section", "sections.yaml", issues);
  detectDuplicateIds(questions, "question", "questions.yaml", issues);

  return {
    issues,
    content: { sections, questions },
  };
}

function detectDuplicateIds<T extends { id: string }>(
  rows: T[],
  kind: string,
  file: string,
  issues: Issue[],
): void {
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.id)) {
      issues.push({
        file,
        path: row.id,
        message: `duplicate ${kind} id ${row.id} — appears in more than one YAML file`,
        level: "error",
      });
    } else {
      seen.add(row.id);
    }
  }
}

function zodIssues(file: string, err: z.ZodError): Issue[] {
  return err.issues.map((iss) => ({
    file,
    path: iss.path.length > 0 ? iss.path.join(".") : "<root>",
    message: iss.message,
    level: "error" as const,
  }));
}

export function reportIssues(issues: Issue[]): {
  errorCount: number;
  warnCount: number;
} {
  const errors = issues.filter((i) => i.level === "error");
  const warns = issues.filter((i) => i.level === "warn");
  for (const iss of issues) {
    const tag = iss.level === "error" ? "ERROR" : "WARN ";
    process.stderr.write(`${tag} ${iss.file}:${iss.path}  ${iss.message}\n`);
  }
  process.stderr.write(
    `\n${errors.length} error(s), ${warns.length} warning(s)\n`,
  );
  return { errorCount: errors.length, warnCount: warns.length };
}
