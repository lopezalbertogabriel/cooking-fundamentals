// One row in the home roadmap. Four variants:
//   section_header — short divider, non-tappable
//   theory          — opens the section's body_blocks
//   practice        — opens the section's practice batch at a given level
//   cross_branch    — opens the synthetic recap node
//
// Accessibility: each card is a single Pressable a11y node. The image
// and status badge are decorative — both hidden from VoiceOver /
// TalkBack so the screen reader doesn't read four separate items per
// card.

import { Image } from "expo-image";
import { Pressable, View } from "react-native";

import {
  getIllustration,
  type IllustrationKey,
} from "@/assets/illustrations/registry";
import { Text } from "@/src/shared/ui/Text";
import { colors, radius, space } from "@/src/shared/theme";

import type { NodeStatus, RoadmapEntry, SectionStatus } from "./buildRoadmap";

export const NODE_CARD_HEIGHT = 80;
export const SECTION_HEADER_HEIGHT = 48;

// Single source of truth for per-entry height so the home's
// getItemLayout can compute precise offsets without measuring.
export function heightForEntry(entry: RoadmapEntry): number {
  return entry.kind === "section_header"
    ? SECTION_HEADER_HEIGHT
    : NODE_CARD_HEIGHT;
}

type Props = {
  entry: RoadmapEntry;
  onPress: () => void;
};

export function RoadmapCard({ entry, onPress }: Props) {
  if (entry.kind === "section_header") return <SectionHeader entry={entry} />;
  return <NodeCard entry={entry} onPress={onPress} />;
}

// ─── section header ─────────────────────────────────────────────────

function SectionHeader({
  entry,
}: {
  entry: Extract<RoadmapEntry, { kind: "section_header" }>;
}) {
  const suffix = suffixForSection(entry.status);
  const muted = entry.status !== "current";
  return (
    <View
      style={{
        height: SECTION_HEADER_HEIGHT,
        flexDirection: "row",
        alignItems: "center",
        gap: space.sm,
        paddingHorizontal: space.md,
      }}
      accessibilityRole="header"
      accessibilityLabel={`${entry.section.title}${suffix ? `, ${suffix.trim()}` : ""}`}
    >
      <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
      <Text
        variant="small"
        muted={muted}
        weight={entry.status === "current" ? "600" : undefined}
      >
        {entry.section.title}
        {suffix}
      </Text>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
    </View>
  );
}

function suffixForSection(status: SectionStatus): string {
  if (status === "mastered") return " ✓";
  if (status === "locked") return " (locked)";
  return "";
}

// ─── node card ──────────────────────────────────────────────────────

type NodeEntry = Exclude<RoadmapEntry, { kind: "section_header" }>;

function NodeCard({ entry, onPress }: { entry: NodeEntry; onPress: () => void }) {
  const isLocked = entry.status === "future";
  const isCurrent = entry.status === "current";

  return (
    <Pressable
      onPress={isLocked ? undefined : onPress}
      disabled={isLocked}
      accessible
      accessibilityRole="button"
      accessibilityLabel={labelFor(entry)}
      accessibilityHint={hintFor(entry)}
      accessibilityState={{ disabled: isLocked, selected: isCurrent }}
      style={{
        height: NODE_CARD_HEIGHT,
        marginVertical: space.xs / 2,
        marginHorizontal: space.md,
        opacity: isLocked ? 0.55 : 1,
      }}
    >
      <View
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          gap: space.md,
          paddingHorizontal: space.md,
          backgroundColor: isCurrent ? colors.bgMuted : colors.bg,
          borderWidth: isCurrent ? 2 : 1,
          borderColor: isCurrent ? colors.primary : colors.border,
          borderRadius: radius.lg,
        }}
      >
        <Illustration entry={entry} />
        <View style={{ flex: 1 }}>
          <Text
            variant="body"
            weight={isCurrent ? "600" : "400"}
            muted={isLocked}
          >
            {titleFor(entry)}
          </Text>
        </View>
        <StatusBadge status={entry.status} />
      </View>
    </Pressable>
  );
}

// ─── illustration ───────────────────────────────────────────────────

function Illustration({ entry }: { entry: NodeEntry }) {
  const key = illustrationKeyFor(entry);
  const source = getIllustration(key);

  const size = 48;
  const a11y = {
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants" as const,
  };

  if (source) {
    return (
      <Image
        source={source}
        style={{ width: size, height: size, borderRadius: radius.full }}
        contentFit="cover"
        {...a11y}
      />
    );
  }

  // Branch-tinted placeholder until real illustrations land.
  const tint = pickPlaceholderTint(entry);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.full,
        backgroundColor: tint,
      }}
      {...a11y}
    />
  );
}

function illustrationKeyFor(entry: NodeEntry): IllustrationKey | string | null {
  if (entry.kind === "cross_branch") return "recap";
  // All node kinds within a section share the section's illustration —
  // continuity over per-node variety (per the brainstorm: cards have
  // a picture, not "every node has its own illustration").
  return entry.section.illustration as IllustrationKey | null;
}

function pickPlaceholderTint(entry: NodeEntry): string {
  if (entry.kind === "cross_branch") return colors.bgMuted;
  switch (entry.section.branch) {
    case "salt":
      return "#fef9c3";
    case "fat":
      return "#fed7aa";
    case "acid":
      return "#bbf7d0";
    case "heat":
      return "#fecaca";
    default:
      return colors.bgMuted;
  }
}

// ─── status badge ──────────────────────────────────────────────────

function StatusBadge({ status }: { status: NodeStatus }) {
  let symbol: string;
  let bg: string;
  let fg: string;
  if (status === "past") {
    symbol = "✓";
    bg = colors.success;
    fg = "#ffffff";
  } else if (status === "current") {
    symbol = "🚩";
    bg = colors.primary;
    fg = "#ffffff";
  } else {
    symbol = "🔒";
    bg = colors.bgMuted;
    fg = colors.fgMuted;
  }

  return (
    <View
      style={{
        width: 28,
        height: 28,
        borderRadius: radius.full,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
      }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text style={{ color: fg, fontSize: 12, lineHeight: 14 }} weight="600">
        {symbol}
      </Text>
    </View>
  );
}

// ─── labels ────────────────────────────────────────────────────────

function titleFor(entry: NodeEntry): string {
  if (entry.kind === "cross_branch") return "Quick recap";
  if (entry.kind === "theory") return "Theory";
  return `Practice · L${entry.level}`;
}

function labelFor(entry: NodeEntry): string {
  // Section context already on the divider header above; just announce
  // the node type + state. Locked leads with 'Locked.' so VO users
  // skip without waiting.
  const t = titleFor(entry);
  if (entry.status === "future") return `Locked. ${t}`;
  if (entry.status === "current") return `${t}, current`;
  return `${t}, done`;
}

function hintFor(entry: NodeEntry): string | undefined {
  if (entry.status === "future") return "Not yet — keep going to unlock";
  if (entry.status === "current") return "Double tap to continue";
  if (entry.kind === "theory") return "Double tap to re-read";
  return undefined;
}
