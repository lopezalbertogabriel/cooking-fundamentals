// Single row in the lookup browser.
//
// Status maps:
//   mastered → ✓ glyph, full color, tappable
//   current  → dot glyph, full color, tappable
//   locked   → lock glyph, muted, not tappable
//
// Tappable rows route to /library/[sectionId] for a read-only theory
// replay. Locked rows surface a quiet "not yet" hint via accessibility
// hint but do nothing on tap.

import { Pressable, View } from "react-native";

import type { SectionStatus } from "@/src/features/learning/pathWindow";
import { Card } from "@/src/shared/ui/Card";
import { Text } from "@/src/shared/ui/Text";
import { colors, radius, space } from "@/src/shared/theme";
import type { Section } from "@/src/shared/content/types";

type Props = {
  section: Section;
  status: SectionStatus;
  onPress: () => void;
};

export function SectionListItem({ section, status, onPress }: Props) {
  const isLocked = status === "locked";
  const muted = isLocked;

  return (
    <Pressable
      onPress={isLocked ? undefined : onPress}
      disabled={isLocked}
      accessibilityRole="button"
      accessibilityHint={isLocked ? "Not yet — finish the earlier sections first" : "Open theory"}
      style={{
        opacity: isLocked ? 0.55 : 1,
      }}
    >
      <Card style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <StatusGlyph status={status} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" weight="600" muted={muted}>
            {section.title}
          </Text>
          {section.branch ? (
            <Text variant="small" muted>
              {section.branch}
            </Text>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}

function StatusGlyph({ status }: { status: SectionStatus }) {
  // Pure visual — kept inline so the row stays one component.
  let symbol: string;
  let bg: string;
  let fg: string;
  if (status === "mastered") {
    symbol = "✓";
    bg = colors.success;
    fg = "#ffffff";
  } else if (status === "current") {
    symbol = "●";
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
    >
      <Text style={{ color: fg, fontSize: 14, lineHeight: 16 }} weight="600">
        {symbol}
      </Text>
    </View>
  );
}
