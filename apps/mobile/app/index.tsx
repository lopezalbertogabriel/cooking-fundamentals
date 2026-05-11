// v1.1 home — upward-climbing roadmap of every section + interleaved
// cross-branch ◆ stops. Replaces the Phase 5 PathWindow + ContinueCard
// + LookupButton layout.
//
// Inverted FlatList semantics: data[0] renders at the visual BOTTOM,
// indices grow upward. Entries are passed in earliest-first order;
// the inverted transform handles the visual direction. No array
// reverse needed.
//
// Tap dispatch:
//   current section / cross-branch → /session (active engagement)
//   past mastered section          → /library/[sectionId] (read-only theory)
//   past mastered cross-branch     → no-op (no theory to re-read)
//   locked                         → no-op (a11y hint says "not yet")

import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef } from "react";
import { FlatList, View } from "react-native";

import { useAuth } from "@/src/features/auth/AuthContext";
import {
  buildRoadmapEntries,
  keyForEntry,
  type RoadmapEntry,
} from "@/src/features/home/buildRoadmap";
import { ROADMAP_CARD_HEIGHT, RoadmapCard } from "@/src/features/home/RoadmapCard";
import { useCurrentNodeId, useMasteredSections } from "@/src/features/learning/usePath";
import { usePathStore } from "@/src/features/learning/pathStore";
import { useAllSections } from "@/src/shared/content/hooks";
import { useReduceMotion } from "@/src/shared/a11y/useReduceMotion";
import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";

export default function Index() {
  const router = useRouter();
  const { signOut } = useAuth();
  const sections = useAllSections();
  const currentNodeId = useCurrentNodeId();
  const mastered = useMasteredSections();
  const reduceMotion = useReduceMotion();
  const lastError = usePathStore((s) => s.lastError);
  const listRef = useRef<FlatList<RoadmapEntry>>(null);

  const entries = useMemo(
    () => buildRoadmapEntries(sections, currentNodeId, mastered),
    [sections, currentNodeId, mastered],
  );
  const currentIndex = useMemo(
    () => entries.findIndex((e) => e.status === "current"),
    [entries],
  );

  // Re-anchor when the current entry moves (user passed a node and
  // returned to home). initialScrollIndex only fires on mount.
  useEffect(() => {
    if (currentIndex < 0) return;
    listRef.current?.scrollToIndex({
      index: currentIndex,
      viewPosition: 0,
      animated: !reduceMotion,
    });
  }, [currentIndex, reduceMotion]);

  const onTap = (entry: RoadmapEntry) => {
    if (entry.status === "locked") return;
    if (entry.status === "current") {
      router.push("/session");
      return;
    }
    // mastered
    if (entry.kind === "section") {
      router.push({ pathname: "/library/[sectionId]", params: { sectionId: entry.section.id } });
    }
    // past cross-branch — no-op
  };

  return (
    <Screen>
      {entries.length === 0 ? (
        <EmptyState />
      ) : (
        <FlatList
          ref={listRef}
          data={entries}
          inverted
          keyExtractor={keyForEntry}
          renderItem={({ item }) => <RoadmapCard entry={item} onPress={() => onTap(item)} />}
          getItemLayout={(_, i) => ({
            length: ROADMAP_CARD_HEIGHT + space.xs * 2,
            offset: (ROADMAP_CARD_HEIGHT + space.xs * 2) * i,
            index: i,
          })}
          // initialScrollIndex puts the item at viewport top by default.
          // With current at "top", the user sees their next step plus
          // what they've already done below it.
          initialScrollIndex={Math.max(0, currentIndex)}
          initialNumToRender={Math.min(entries.length, 12)}
          windowSize={5}
          removeClippedSubviews={false}
          onScrollToIndexFailed={(info) => {
            // Fallback for the race when getItemLayout disagrees with
            // measured layout (e.g. async fonts settle after first paint).
            listRef.current?.scrollToOffset({
              offset: info.averageItemLength * info.index,
              animated: false,
            });
            setTimeout(() => {
              listRef.current?.scrollToIndex({ index: info.index, animated: false });
            }, 50);
          }}
          contentContainerStyle={{ paddingHorizontal: space.md, paddingVertical: space.md }}
        />
      )}

      {lastError ? (
        <Card style={{ margin: space.md }}>
          <Text variant="small" muted>
            Sync hiccup: {lastError}
          </Text>
        </Card>
      ) : null}

      <View style={{ paddingVertical: space.md, alignItems: "center" }}>
        <Button label="Sign out" variant="ghost" onPress={signOut} />
      </View>
    </Screen>
  );
}

function EmptyState() {
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: space.lg }}>
      <Card style={{ gap: space.sm }}>
        <Text variant="title">No curriculum loaded</Text>
        <Text variant="body" muted>
          The content store hasn’t populated any sections yet. If this persists, check
          that the seed script ran against the same Supabase project the app is configured for.
        </Text>
      </Card>
    </View>
  );
}
