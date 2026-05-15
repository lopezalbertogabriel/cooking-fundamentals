// Pure roadmap builder. Returns the flat sequence of entries the home
// screen renders: every individual node (theory + each practice) in
// every section, separated by section_header dividers, with synthetic
// cross-branch ◆ stops interleaved every CROSS_BRANCH_EVERY sections.
//
// The output is consumed by an inverted FlatList — index 0 sits at
// the visual bottom (earliest in the journey), indices grow upward.
//
// Per-node entries (not per-section) so the home is a real path the
// user advances through, one card at a time — mirroring the engine's
// internal node sequence. The brainstorm calls this out explicitly:
// "list of nodes advances upwards", "node cards have a picture".

import {
  CROSS_BRANCH_EVERY,
  parseNodeId,
  sectionNodeId,
} from "@/src/features/learning/path";
import type {
  CognitiveLevel,
  Section,
  SectionNode,
} from "@/src/shared/content/types";

export type NodeStatus = "past" | "current" | "future";
export type SectionStatus = "mastered" | "current" | "locked";

export type RoadmapEntry =
  // Section divider — non-tappable, scannable grouping anchor.
  | {
      kind: "section_header";
      section: Section;
      status: SectionStatus;
    }
  // Theory node — opens the section's body_blocks.
  | {
      kind: "theory";
      section: Section;
      nodeId: string;
      status: NodeStatus;
    }
  // Practice node at a specific cognitive level.
  | {
      kind: "practice";
      section: Section;
      level: CognitiveLevel;
      nodeId: string;
      status: NodeStatus;
    }
  // Cross-branch ◆ recap stop, runtime-synthetic.
  | {
      kind: "cross_branch";
      afterSectionId: string;
      nodeId: string;             // synthetic id (matches engine's encoding)
      status: NodeStatus;
    };

export function buildRoadmapEntries(
  sections: Section[],
  currentNodeId: string | null,
  masteredSectionIds: ReadonlySet<string>,
): RoadmapEntry[] {
  const sorted = [...sections].sort((a, b) => a.ordinal - b.ordinal);
  const parsed = currentNodeId ? parseNodeId(currentNodeId) : null;

  const currentSectionId =
    parsed && parsed.kind === "section" ? parsed.section_id : null;
  const currentNodeIndex =
    parsed && parsed.kind === "section" ? parsed.index : -1;
  const currentCrossBranchAfter =
    parsed && parsed.kind === "cross_branch" ? parsed.afterSectionId : null;

  const entries: RoadmapEntry[] = [];

  for (let sIdx = 0; sIdx < sorted.length; sIdx++) {
    const section = sorted[sIdx];
    const isMastered = masteredSectionIds.has(section.id);
    const isCurrent = section.id === currentSectionId;
    const sectionStatus: SectionStatus = isMastered
      ? "mastered"
      : isCurrent
        ? "current"
        : "locked";

    // Section divider first (renders below the section's nodes under
    // inversion — see below for ordering note).
    entries.push({ kind: "section_header", section, status: sectionStatus });

    // Then each node in author-declared order.
    for (let nIdx = 0; nIdx < section.nodes.length; nIdx++) {
      const node = section.nodes[nIdx];
      const nodeStatus: NodeStatus = isMastered
        ? "past"
        : isCurrent
          ? nIdx < currentNodeIndex
            ? "past"
            : nIdx === currentNodeIndex
              ? "current"
              : "future"
          : "future";
      const nodeId = sectionNodeId(section.id, nIdx);

      entries.push(buildNodeEntry(section, node, nIdx, nodeId, nodeStatus));
    }

    // Cross-branch stop after every CROSS_BRANCH_EVERY-th section,
    // mirroring the engine's insertion rule. Skip the trailing one
    // (no recap if there's nothing left to ramp toward).
    const isCrossBranchSlot = (sIdx + 1) % CROSS_BRANCH_EVERY === 0;
    const isLastSection = sIdx === sorted.length - 1;
    if (isCrossBranchSlot && !isLastSection) {
      const cbStatus: NodeStatus =
        currentCrossBranchAfter === section.id
          ? "current"
          : everyMastered(sorted.slice(0, sIdx + 1), masteredSectionIds) &&
              userHasMovedPast(section.id, sorted, parsed)
            ? "past"
            : "future";
      entries.push({
        kind: "cross_branch",
        afterSectionId: section.id,
        nodeId: `n_cb_after_${section.id}`,
        status: cbStatus,
      });
    }
  }

  return entries;
}

function buildNodeEntry(
  section: Section,
  node: SectionNode,
  nIdx: number,
  nodeId: string,
  status: NodeStatus,
): RoadmapEntry {
  if (node.kind === "theory") {
    return { kind: "theory", section, nodeId, status };
  }
  return {
    kind: "practice",
    section,
    level: node.level,
    nodeId,
    status,
  };
}

function everyMastered(
  sections: Section[],
  mastered: ReadonlySet<string>,
): boolean {
  return sections.every((s) => mastered.has(s.id));
}

function userHasMovedPast(
  afterSectionId: string,
  sections: Section[],
  parsed: ReturnType<typeof parseNodeId>,
): boolean {
  if (!parsed) return true; // curriculum complete
  const afterIdx = sections.findIndex((s) => s.id === afterSectionId);
  if (afterIdx < 0) return false;

  if (parsed.kind === "section") {
    const currentIdx = sections.findIndex((s) => s.id === parsed.section_id);
    return currentIdx > afterIdx;
  }
  const cbAfterIdx = sections.findIndex(
    (s) => s.id === parsed.afterSectionId,
  );
  return cbAfterIdx > afterIdx;
}

// Stable key for FlatList. Section headers don't have a synthetic node
// id, so prefix by entry kind for uniqueness.
export function keyForEntry(entry: RoadmapEntry): string {
  if (entry.kind === "section_header") return `h:${entry.section.id}`;
  return entry.nodeId;
}
