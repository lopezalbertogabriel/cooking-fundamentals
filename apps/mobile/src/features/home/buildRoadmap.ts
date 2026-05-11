// Pure roadmap builder. Returns the flat sequence of cards the home
// screen renders: every section in ordinal order, interleaved with
// synthetic cross-branch ◆ stops every 2 sections (mirroring the
// engine's insertion rule in features/learning/path.ts).
//
// The output is consumed by an inverted FlatList — index 0 sits at
// the visual bottom (earliest in the journey), indices grow upward.
//
// Cross-branch positions are deterministic ("after every 2 sections")
// so we can pre-render future cross-branch stops as locked cards,
// giving the user honest visibility into the shape of the journey.

import { CROSS_BRANCH_EVERY, parseNodeId } from "@/src/features/learning/path";
import type { Section } from "@/src/shared/content/types";

export type EntryStatus = "mastered" | "current" | "locked";

export type RoadmapEntry =
  | { kind: "section"; section: Section; status: EntryStatus }
  | {
      kind: "cross_branch";
      // Synthetic id used for keyExtractor and tap routing. The engine's
      // real cross-branch id (when this slot is the user's current
      // node) is `n_cb_after_<afterSectionId>`. The roadmap uses the
      // same string so the current-entry detection lines up.
      id: string;
      afterSectionId: string;
      status: EntryStatus;
    };

export function buildRoadmapEntries(
  sections: Section[],
  currentNodeId: string | null,
  masteredSectionIds: ReadonlySet<string>,
): RoadmapEntry[] {
  const sorted = [...sections].sort((a, b) => a.ordinal - b.ordinal);

  // Decode the user's current position once.
  const parsed = currentNodeId ? parseNodeId(currentNodeId) : null;
  const currentSectionId =
    parsed && parsed.kind === "section" ? parsed.section_id : null;
  const currentCrossBranchAfter =
    parsed && parsed.kind === "cross_branch" ? parsed.afterSectionId : null;

  // Index sections by id for quick "is this section mastered?" lookups.
  // (masteredSectionIds is already a Set; this is for clarity downstream.)
  const isMastered = (id: string) => masteredSectionIds.has(id);

  // Walk sections in order, emitting each section's entry and inserting
  // a cross-branch stop after every Nth section (where N comes from the
  // engine's CROSS_BRANCH_EVERY constant). Status of each entry depends
  // on the user's current position relative to it.
  const entries: RoadmapEntry[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const section = sorted[i];
    entries.push({
      kind: "section",
      section,
      status:
        section.id === currentSectionId
          ? "current"
          : isMastered(section.id)
            ? "mastered"
            : "locked",
    });

    // Insert a cross-branch stop after every CROSS_BRANCH_EVERY-th
    // section (positions 2, 4, 6, ...). Skip the trailing one if it
    // would land after the very last section — there's no recap if
    // there's nothing left to ramp toward.
    const isCrossBranchSlot = (i + 1) % CROSS_BRANCH_EVERY === 0;
    const isLastSection = i === sorted.length - 1;
    if (isCrossBranchSlot && !isLastSection) {
      entries.push({
        kind: "cross_branch",
        id: `n_cb_after_${section.id}`,
        afterSectionId: section.id,
        status:
          currentCrossBranchAfter === section.id
            ? "current"
            : // Mastered if every prior section (1..i+1) is mastered and
              // the user has moved past this cross-branch (current is on
              // a later section or another later cross-branch).
              everyMastered(sorted.slice(0, i + 1), masteredSectionIds) &&
                userHasMovedPast(section.id, sorted, parsed, masteredSectionIds)
              ? "mastered"
              : "locked",
      });
    }
  }

  return entries;
}

function everyMastered(
  sections: Section[],
  mastered: ReadonlySet<string>,
): boolean {
  return sections.every((s) => mastered.has(s.id));
}

// True if the user's current position is strictly past the cross-branch
// stop that lives after `afterSectionId`. The cross-branch is past when
// either (a) the user is on a later section, or (b) the user is on a
// later cross-branch.
function userHasMovedPast(
  afterSectionId: string,
  sections: Section[],
  parsed: ReturnType<typeof parseNodeId>,
  mastered: ReadonlySet<string>,
): boolean {
  if (!parsed) {
    // No current — curriculum complete. Past cross-branches are
    // mastered only if their bracketing sections are all mastered.
    return everyMastered(sections, mastered);
  }
  const afterIdx = sections.findIndex((s) => s.id === afterSectionId);
  if (afterIdx < 0) return false;

  if (parsed.kind === "section") {
    const currentIdx = sections.findIndex((s) => s.id === parsed.section_id);
    return currentIdx > afterIdx;
  }
  // parsed.kind === "cross_branch"
  const cbAfterIdx = sections.findIndex(
    (s) => s.id === parsed.afterSectionId,
  );
  return cbAfterIdx > afterIdx;
}

// Stable key for FlatList. Sections use their id directly; cross-branch
// entries use the synthetic `id` field already on the entry.
export function keyForEntry(entry: RoadmapEntry): string {
  return entry.kind === "section" ? entry.section.id : entry.id;
}
