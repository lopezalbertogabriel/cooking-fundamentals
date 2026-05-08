// Selector hooks over the curriculum store. Use these from components
// instead of pulling the whole store — Zustand re-renders only when
// the selected slice changes.

import { useContentStore } from "./store";
import type { CognitiveLevel, Question, Section } from "./types";

export function useContentStatus(): "idle" | "hydrating" | "ready" | "gated" {
  return useContentStore((s) => s.status);
}

export function useAllSections(): Section[] {
  return useContentStore((s) => s.sections);
}

export function useSection(id: string): Section | undefined {
  return useContentStore((s) => s.sections.find((sec) => sec.id === id));
}

// Returns every question for (section_id, level). The engine selects 3
// from this pool per practice node; ordering / shuffling is the
// caller's responsibility.
export function useQuestionsForLevel(
  sectionId: string,
  level: CognitiveLevel,
): Question[] {
  return useContentStore(
    (s) => s.questionIndex.get(sectionId)?.get(level) ?? [],
  );
}

// All questions whose section_id is in the given set — used by the
// cross-branch ◆ selection logic in Phase 3.
export function useQuestionsForSections(sectionIds: string[]): Question[] {
  return useContentStore((s) => {
    const set = new Set(sectionIds);
    return s.questions.filter((q) => set.has(q.section_id));
  });
}
