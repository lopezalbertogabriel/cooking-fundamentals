// Selector hooks over the path store. Same stable-reference rules as
// the content selectors — return frozen sentinels for empty values.

import { useContentStore } from "@/src/shared/content/store";

import { getCurrentRuntimeNode, type RuntimeNode } from "./path";
import { usePathStore } from "./pathStore";

const EMPTY_MASTERED: ReadonlySet<string> = Object.freeze(new Set<string>());

export function usePathStatus(): "idle" | "bootstrapping" | "ready" | "error" {
  return usePathStore((s) => s.status);
}

export function useCurrentNodeId(): string | null {
  return usePathStore((s) => s.currentNodeId);
}

export function useMasteredSections(): ReadonlySet<string> {
  return usePathStore((s) => (s.masteredSectionIds.size === 0 ? EMPTY_MASTERED : s.masteredSectionIds));
}

export function useIsSectionMastered(sectionId: string): boolean {
  return usePathStore((s) => s.masteredSectionIds.has(sectionId));
}

// Returns the descriptor for the user's current node, or null if no
// path state yet / curriculum complete. Recomputes when current_node_id
// or the sections list changes.
export function useCurrentRuntimeNode(): RuntimeNode | null {
  const currentNodeId = useCurrentNodeId();
  const sections = useContentStore((s) => s.sections);
  if (!currentNodeId) return null;
  return getCurrentRuntimeNode(currentNodeId, sections);
}
