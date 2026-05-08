// Selector hooks over the curriculum store. Zustand uses Object.is for
// selector equality, so each selector must return a stable reference
// when the underlying data hasn't changed. Returning a fresh array
// literal (e.g. `?? []`) on every call causes infinite re-renders.

import { useContentStore } from "./store";
import type { CognitiveLevel, Question, Section } from "./types";

// Stable empty-array sentinel — reused so misses don't churn references.
const EMPTY_QUESTIONS: readonly Question[] = Object.freeze([]);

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
): readonly Question[] {
  return useContentStore(
    (s) => s.questionIndex.get(sectionId)?.get(level) ?? EMPTY_QUESTIONS,
  );
}
