// Vertical path window for the home screen. Renders a slice of the
// curriculum centered on the user's current position:
//   [previous mastered section header (if any)]
//   [current section: header + every node in the section]
//   [next locked section header (if any)]
//
// Or, if the user is on a cross-branch ◆ between sections, the window
// shows a recap callout instead of any section's body.
//
// Style notes:
//   - Past nodes: filled icon, full color
//   - Current node: filled icon + ← Next badge
//   - Future nodes: outlined icon, muted color
//   - Section headers: dashes flanking the title; ✓ for mastered,
//     (locked) for future

import { View } from "react-native";

import {
  useCurrentNodeId,
  useCurrentRuntimeNode,
  useMasteredSections,
} from "@/src/features/learning/usePath";
import { buildSectionViews, pickWindowSlice, type NodeView, type SectionView } from "@/src/features/learning/pathWindow";
import { useAllSections } from "@/src/shared/content/hooks";
import { Card } from "@/src/shared/ui/Card";
import { Text } from "@/src/shared/ui/Text";
import { colors, space } from "@/src/shared/theme";

export function PathWindow() {
  const sections = useAllSections();
  const currentNodeId = useCurrentNodeId();
  const masteredSet = useMasteredSections();
  const current = useCurrentRuntimeNode();

  const isOnCrossBranch = current?.kind === "cross_branch";
  const isComplete = current === null;

  // Cross-branch standalone callout — not part of a section.
  if (isOnCrossBranch) {
    return (
      <View style={{ gap: space.md }}>
        <SectionDivider title="Quick recap" status="current" />
        <Card style={{ gap: space.xs }}>
          <Text variant="body">
            A short mix of what you’ve already learned. Nothing here is graded.
          </Text>
        </Card>
      </View>
    );
  }

  if (isComplete) {
    return (
      <View style={{ gap: space.md }}>
        <SectionDivider title="All done" status="mastered" />
        <Card style={{ gap: space.xs }}>
          <Text variant="body" muted>
            You’ve worked through every section. Open the lookup to revisit any of them.
          </Text>
        </Card>
      </View>
    );
  }

  const views = buildSectionViews(currentNodeId, sections, masteredSet);
  const window = pickWindowSlice(views);

  return (
    <View style={{ gap: space.lg }}>
      {window.map((view) => (
        <SectionBlock key={view.section.id} view={view} />
      ))}
    </View>
  );
}

function SectionBlock({ view }: { view: SectionView }) {
  // Past sections collapse to a header-only "── Title ── ✓" line.
  // Current expands to show its node list. Future sections also
  // collapse to a header but with a "(locked)" suffix.
  if (view.status !== "current") {
    return <SectionDivider title={view.section.title} status={view.status} />;
  }

  return (
    <View style={{ gap: space.sm }}>
      <SectionDivider title={view.section.title} status="current" />
      <View style={{ gap: space.xs, paddingLeft: space.sm }}>
        {view.nodes.map((node) => (
          <NodeRow key={node.index} node={node} />
        ))}
      </View>
    </View>
  );
}

function SectionDivider({
  title,
  status,
}: {
  title: string;
  status: SectionStatusProp;
}) {
  const muted = status !== "current";
  const suffix = status === "mastered" ? " ✓" : status === "locked" ? " (locked)" : "";
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space.sm,
      }}
    >
      <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
      <Text variant="small" muted={muted} weight={status === "current" ? "600" : undefined}>
        {title}
        {suffix}
      </Text>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
    </View>
  );
}

type SectionStatusProp = "mastered" | "current" | "locked";

function NodeRow({ node }: { node: NodeView }) {
  const isCurrent = node.status === "current";
  const isPast = node.status === "past";
  const muted = node.status === "future";

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space.sm,
      }}
    >
      <NodeGlyph node={node} />
      <Text variant="body" muted={muted} weight={isCurrent ? "600" : undefined}>
        {labelFor(node)}
      </Text>
      {isCurrent ? (
        <Text variant="small" muted style={{ marginLeft: "auto" }}>
          ← Next
        </Text>
      ) : isPast ? (
        <Text variant="small" muted style={{ marginLeft: "auto" }}>
          ✓
        </Text>
      ) : null}
    </View>
  );
}

function NodeGlyph({ node }: { node: NodeView }) {
  // Theory: ★, Practice: ○ (future) / ● (past or current).
  // Color: full when past/current, muted when future.
  const filled = node.status !== "future";
  const color = node.status === "future" ? colors.fgMuted : colors.fg;

  let symbol: string;
  if (node.kind === "theory") {
    symbol = "★";
  } else {
    symbol = filled ? "●" : "○";
  }

  return (
    <Text style={{ width: 18, color, fontSize: 16, lineHeight: 20 }}>{symbol}</Text>
  );
}

function labelFor(node: NodeView): string {
  if (node.kind === "theory") return "Theory";
  return `Practice · L${node.level ?? "?"}`;
}
