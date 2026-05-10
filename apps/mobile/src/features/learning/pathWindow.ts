// Path window builder. Pure derivation from path state + content —
// returns a structured view of "where the user is" for the home screen
// to render.
//
// Shape: an array of SectionView objects, one per section in ordinal
// order. Each section knows its own status (mastered / current /
// locked) and carries its node list with per-node status.
//
// Cross-branch ◆ slots are not part of any section's nodes — they're
// engine-inserted at runtime. The path window doesn't try to
// retrospectively place past cross-branches; if the user is currently
// ON a cross-branch, that's a special case the home screen renders
// inline instead of inside a section.

import type { Section } from "@/src/shared/content/types";

import { parseNodeId } from "./path";

export type NodeStatus = "past" | "current" | "future";
export type SectionStatus = "mastered" | "current" | "locked";

export type NodeView = {
  index: number;                    // position in section.nodes
  kind: "theory" | "practice";
  level: 1 | 2 | 3 | 4 | 5 | null;  // null for theory
  status: NodeStatus;
};

export type SectionView = {
  section: Section;
  status: SectionStatus;
  nodes: NodeView[];
};

export function buildSectionViews(
  currentNodeId: string | null,
  sections: Section[],
  masteredSectionIds: ReadonlySet<string>,
): SectionView[] {
  const parsed = currentNodeId ? parseNodeId(currentNodeId) : null;

  // The "current section" is whichever section contains the user's
  // current section node. Cross-branch nodes don't belong to any
  // section — when the user's on one, no SectionView is marked
  // 'current' (home renders the cross-branch separately).
  const currentSectionId =
    parsed && parsed.kind === "section" ? parsed.section_id : null;
  const currentNodeIndex =
    parsed && parsed.kind === "section" ? parsed.index : -1;

  return sections.map((section) => {
    const isMastered = masteredSectionIds.has(section.id);
    const isCurrent = section.id === currentSectionId;
    const status: SectionStatus = isMastered
      ? "mastered"
      : isCurrent
        ? "current"
        : "locked";

    const nodes: NodeView[] = section.nodes.map((sn, index) => {
      let nodeStatus: NodeStatus;
      if (isMastered) {
        nodeStatus = "past";
      } else if (isCurrent) {
        if (index < currentNodeIndex) nodeStatus = "past";
        else if (index === currentNodeIndex) nodeStatus = "current";
        else nodeStatus = "future";
      } else {
        nodeStatus = "future";
      }

      return {
        index,
        kind: sn.kind,
        level: sn.kind === "practice" ? sn.level : null,
        status: nodeStatus,
      };
    });

    return { section, status, nodes };
  });
}

// Picks the slice of section views to actually render in the home
// path window. For the user's current section (or first locked if
// curriculum complete), returns:
//   [previous mastered (if any)] [current] [next locked (if any)]
//
// This keeps the window focused without trying to fit the whole
// curriculum on screen — the lookup browser (Phase 6) handles the
// full list.
export function pickWindowSlice(views: SectionView[]): SectionView[] {
  const currentIdx = views.findIndex((v) => v.status === "current");

  // No current — either curriculum complete (all mastered) or no
  // sections. Show the last mastered + a hint (handled by caller).
  if (currentIdx < 0) {
    const lastMastered = [...views].reverse().find((v) => v.status === "mastered");
    return lastMastered ? [lastMastered] : [];
  }

  const start = Math.max(0, currentIdx - 1);
  const end = Math.min(views.length, currentIdx + 2); // current + 1 ahead
  return views.slice(start, end);
}
