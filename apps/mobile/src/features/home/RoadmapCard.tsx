// One row in the home roadmap. Three regions: illustration left,
// title middle, status indicator right. Fixed height so the
// inverted FlatList's getItemLayout stays exact.
//
// Accessibility: the Pressable is the single a11y node for the card.
// The illustration and status badge are decorative — both are hidden
// from VoiceOver / TalkBack so the screen reader doesn't read four
// separate items per card.

import { Image } from "expo-image";
import { Pressable, View } from "react-native";

import {
  getIllustration,
  type IllustrationKey,
} from "@/assets/illustrations/registry";
import { Text } from "@/src/shared/ui/Text";
import { colors, radius, space } from "@/src/shared/theme";

import type { RoadmapEntry } from "./buildRoadmap";

export const ROADMAP_CARD_HEIGHT = 96;

type Props = {
  entry: RoadmapEntry;
  onPress: () => void;
};

export function RoadmapCard({ entry, onPress }: Props) {
  const isLocked = entry.status === "locked";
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
        height: ROADMAP_CARD_HEIGHT,
        marginVertical: space.xs,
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
          <Text variant="body" weight={isCurrent ? "600" : "400"} muted={isLocked}>
            {titleFor(entry)}
          </Text>
        </View>
        <StatusBadge status={entry.status} />
      </View>
    </Pressable>
  );
}

// ─── illustration ───────────────────────────────────────────────────

function Illustration({ entry }: { entry: RoadmapEntry }) {
  const key =
    entry.kind === "section"
      ? (entry.section.illustration as IllustrationKey | null)
      : ("recap" as IllustrationKey);
  const source = getIllustration(key);

  const size = 56;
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

  // Placeholder fallback: colored circle. Tinted by branch when
  // available so different sections still feel distinct without
  // illustrations. Cross-branch falls back to a neutral muted tone.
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

function pickPlaceholderTint(entry: RoadmapEntry): string {
  if (entry.kind !== "section") return colors.bgMuted;
  // Very light branch-tinted placeholder until real illustrations land.
  // Defer real branch palette to a future visual pass; these are just
  // soft pastels to differentiate sections at a glance.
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

function StatusBadge({ status }: { status: RoadmapEntry["status"] }) {
  let symbol: string;
  let bg: string;
  let fg: string;
  if (status === "mastered") {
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
        width: 32,
        height: 32,
        borderRadius: radius.full,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
      }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text style={{ color: fg, fontSize: 14, lineHeight: 16 }} weight="600">
        {symbol}
      </Text>
    </View>
  );
}

// ─── labels ────────────────────────────────────────────────────────

function titleFor(entry: RoadmapEntry): string {
  return entry.kind === "section" ? entry.section.title : "Quick recap";
}

// Locked → lead with "Locked." (VoiceOver users skip without waiting
// for trailing state). Current/mastered → title first, state at end
// so the reader-appended state doesn't double up.
function labelFor(entry: RoadmapEntry): string {
  const title = titleFor(entry);
  if (entry.status === "locked") return `Locked. ${title}`;
  if (entry.status === "current") return `${title}, current`;
  // mastered
  return entry.kind === "section" ? `${title}, mastered` : `${title}, done`;
}

function hintFor(entry: RoadmapEntry): string | undefined {
  if (entry.status === "locked") {
    return "Complete the previous sections to unlock";
  }
  if (entry.status === "current") {
    return "Double tap to continue";
  }
  if (entry.kind === "section") {
    return "Double tap to re-read the theory";
  }
  return undefined;
}
