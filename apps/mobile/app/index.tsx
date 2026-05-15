// v1.1 home — upward-climbing roadmap of every node + interleaved
// section dividers + cross-branch ◆ stops. One row per node
// (theory + each practice) so the user sees the whole journey, not
// just section-level milestones.
//
// Inverted FlatList semantics: data[0] renders at the visual BOTTOM,
// indices grow upward. Entries are passed in earliest-first order;
// the inverted transform handles the visual direction.
//
// Tap dispatch:
//   current node                  → /session (active engagement)
//   past mastered theory/practice → /library/[sectionId] (read-only theory)
//   past mastered cross-branch    → no-op (no theory to re-read)
//   section_header / locked       → no-op

import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef } from "react";
import { FlatList, View } from "react-native";

import { useAuth } from "@/src/features/auth/AuthContext";
import {
  buildRoadmapEntries,
  keyForEntry,
  type RoadmapEntry,
} from "@/src/features/home/buildRoadmap";
import { RoadmapCard, heightForEntry } from "@/src/features/home/RoadmapCard";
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

  // Pre-compute the cumulative offset for each entry so getItemLayout
  // is O(1) per call (variable heights — headers shorter than nodes).
  const offsets = useMemo(() => {
    const out = new Array<number>(entries.length);
    let total = 0;
    for (let i = 0; i < entries.length; i++) {
      out[i] = total;
      total += heightForEntry(entries[i]);
    }
    return out;
  }, [entries]);

  const currentIndex = useMemo(
    () =>
      entries.findIndex(
        (e) =>
          e.kind !== "section_header" && e.status === "current",
      ),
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
    if (entry.kind === "section_header") return;
    if (entry.status === "future") return;
    if (entry.status === "current") {
      router.push("/session");
      return;
    }
    // past — re-read theory for the section. Cross-branch past = no-op
    // since there's no theory associated.
    if (entry.kind === "cross_branch") return;
    router.push({
      pathname: "/library/[sectionId]",
      params: { sectionId: entry.section.id },
    });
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
          renderItem={({ item }) => (
            <RoadmapCard entry={item} onPress={() => onTap(item)} />
          )}
          getItemLayout={(_, i) => ({
            length: heightForEntry(entries[i]),
            offset: offsets[i] ?? 0,
            index: i,
          })}
          initialScrollIndex={Math.max(0, currentIndex)}
          initialNumToRender={Math.min(entries.length, 16)}
          windowSize={5}
          removeClippedSubviews={false}
          onScrollToIndexFailed={(info) => {
            listRef.current?.scrollToOffset({
              offset: info.averageItemLength * info.index,
              animated: false,
            });
            setTimeout(() => {
              listRef.current?.scrollToIndex({ index: info.index, animated: false });
            }, 50);
          }}
          contentContainerStyle={{ paddingVertical: space.md }}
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
