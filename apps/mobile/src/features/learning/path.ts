// Pure path engine. Walks the section list + author-declared
// section.nodes sequence and decides "what node is the user on?"
// + "what node comes next?"
//
// Cross-branch ◆ insertion: every 2 completed sections, a synthetic
// cross_branch node sits between them. The engine doesn't pick the
// questions for it — that's the renderer's job (Phase 4 reads via
// useQuestionsForSections(masteredSet)). The engine only knows when
// a cross_branch slot is due.
//
// Synthetic node id formats:
//   n_<section_id>_<index>            section node, index 0 = theory, 1+ = practice
//   n_cb_after_<section_id>           cross_branch slot AFTER that section completes
//   n_done                            terminal sentinel — curriculum complete

import type { CognitiveLevel, Section, SectionNode } from "@/src/shared/content/types";

// Lightweight descriptor used by hooks + renderers. No questions
// embedded — the renderer resolves the question pool via useQuestionsForLevel
// or useQuestionsForSections so it stays reactive to content updates.
export type RuntimeNode =
  | { id: string; kind: "theory"; section: Section }
  | { id: string; kind: "practice"; section: Section; level: CognitiveLevel; isLastInSection: boolean }
  | { id: string; kind: "cross_branch"; afterSectionId: string };

type ParsedNodeId =
  | { kind: "section"; section_id: string; index: number }
  | { kind: "cross_branch"; afterSectionId: string };

// ─── encoders ───────────────────────────────────────────────────────

// Terminal sentinel persisted to user_path_state.current_node_id once
// the user has finished every section. Recognised by parseNodeId
// (returns null) so the renderer can show the curriculum-complete
// terminal screen.
export const DONE_NODE_ID = "n_done";

// Engine inserts a cross-branch recap after every Nth completed section.
// Exported so the home roadmap builder (features/home/buildRoadmap.ts)
// pre-renders cross-branch stops at the same cadence — both consumers
// reference this constant to prevent drift.
export const CROSS_BRANCH_EVERY = 2;

export function sectionNodeId(sectionId: string, index: number): string {
  return `n_${sectionId}_${index}`;
}

export function crossBranchNodeId(afterSectionId: string): string {
  return `n_cb_after_${afterSectionId}`;
}

// ─── decoder ────────────────────────────────────────────────────────

export function parseNodeId(nodeId: string): ParsedNodeId | null {
  // Terminal sentinel — returns null so getCurrentRuntimeNode signals
  // curriculum complete and the renderer can show the terminal screen.
  if (nodeId === DONE_NODE_ID) return null;

  // Cross-branch first (more specific prefix).
  const cb = /^n_cb_after_(.+)$/.exec(nodeId);
  if (cb) return { kind: "cross_branch", afterSectionId: cb[1] };

  // Section node: n_<section_id>_<index>. section_id can contain
  // underscores, so split on the LAST underscore (greedy + backtrack).
  const m = /^n_(.+)_(\d+)$/.exec(nodeId);
  if (!m) return null;
  return { kind: "section", section_id: m[1], index: parseInt(m[2], 10) };
}

// ─── resolve current ────────────────────────────────────────────────

// Returns the descriptor for whichever node the user is currently on,
// or null if the curriculum is complete (current_node_id is past the
// end of the sequence).
export function getCurrentRuntimeNode(
  currentNodeId: string,
  sections: Section[],
): RuntimeNode | null {
  const parsed = parseNodeId(currentNodeId);
  if (!parsed) return null;

  if (parsed.kind === "cross_branch") {
    return { id: currentNodeId, kind: "cross_branch", afterSectionId: parsed.afterSectionId };
  }

  const section = sections.find((s) => s.id === parsed.section_id);
  if (!section) return null;
  const sn = section.nodes[parsed.index];
  if (!sn) return null;

  if (sn.kind === "theory") {
    return { id: currentNodeId, kind: "theory", section };
  }
  return {
    id: currentNodeId,
    kind: "practice",
    section,
    level: sn.level,
    isLastInSection: parsed.index === section.nodes.length - 1,
  };
}

// ─── advance ────────────────────────────────────────────────────────

// Result of "what should happen when this node passes?"
//   - nextNodeId: where the user moves to. Always non-null on a real
//     advance; equals DONE_NODE_ID when the curriculum is complete.
//   - newSectionsSinceCb: updated cross-branch counter
//   - masteredSectionId: set when the user just passed the LAST practice
//     node of a section, signalling that user_section_state.mastered_at
//     should be written
//
// The function returns null when there's nothing to do (already on the
// done sentinel, or current node id is unparseable / references a
// missing section). Callers should treat null as a no-op.
export type AdvanceResult = {
  nextNodeId: string;
  newSectionsSinceCb: number;
  masteredSectionId: string | null;
};

export function advanceFrom(
  completedNodeId: string,
  sectionsSinceCb: number,
  sections: Section[],
): AdvanceResult | null {
  // Already terminal — nothing to advance.
  if (completedNodeId === DONE_NODE_ID) return null;

  const parsed = parseNodeId(completedNodeId);
  if (!parsed) return null;

  // Cross-branch passed → reset counter, advance to next section's theory.
  if (parsed.kind === "cross_branch") {
    const next = nextSectionAfter(parsed.afterSectionId, sections);
    return {
      nextNodeId: next ? sectionNodeId(next.id, 0) : DONE_NODE_ID,
      newSectionsSinceCb: 0,
      masteredSectionId: null,
    };
  }

  // Section node passed.
  const section = sections.find((s) => s.id === parsed.section_id);
  if (!section) return null;

  const nextIndexInSection = parsed.index + 1;
  const moreNodesInSection = nextIndexInSection < section.nodes.length;

  if (moreNodesInSection) {
    return {
      nextNodeId: sectionNodeId(section.id, nextIndexInSection),
      newSectionsSinceCb: sectionsSinceCb,
      masteredSectionId: null,
    };
  }

  // Last node of section just completed → section is mastered.
  // Decide whether to insert a cross_branch before the next section.
  const masteredSectionId = section.id;

  if (sectionsSinceCb >= CROSS_BRANCH_EVERY - 1) {
    // CROSS_BRANCH_EVERY sections completed since last cross_branch — insert one now.
    // Counter stays at the threshold during the cross_branch; resets to 0 once
    // the cross_branch passes.
    return {
      nextNodeId: crossBranchNodeId(section.id),
      newSectionsSinceCb: 1,
      masteredSectionId,
    };
  }

  // Otherwise advance straight to next section's theory.
  const next = nextSectionAfter(section.id, sections);
  return {
    nextNodeId: next ? sectionNodeId(next.id, 0) : DONE_NODE_ID,
    newSectionsSinceCb: 1,
    masteredSectionId,
  };
}

// ─── helpers ────────────────────────────────────────────────────────

function nextSectionAfter(sectionId: string, sections: Section[]): Section | null {
  const idx = sections.findIndex((s) => s.id === sectionId);
  if (idx < 0) return null;
  return sections[idx + 1] ?? null;
}

// First node of the curriculum — used by bootstrap when a user has no
// path_state row yet.
export function initialNodeId(sections: Section[]): string | null {
  const first = sections[0];
  if (!first) return null;
  return sectionNodeId(first.id, 0);
}

// Convenience: the node a user is on right now isn't ALWAYS a section
// node — they might be on a cross_branch. This helps callers ask
// "is the user's current node a practice node? if so, at what level?"
// without re-parsing.
export function nodeKindOf(nodeId: string, sections: Section[]): RuntimeNode["kind"] | null {
  const node = getCurrentRuntimeNode(nodeId, sections);
  return node?.kind ?? null;
}

// Re-export for tests / Phase 4 renderer convenience.
export type { Section, SectionNode };
