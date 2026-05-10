// Lookup browser. Lists every section in ordinal order — the
// curriculum at a glance.
//
// Mastered + current sections are tappable for a read-only theory
// replay. Future sections render greyed and don't open. No DB writes
// happen anywhere in this branch of the app.

import { Stack, useRouter } from "expo-router";
import { View } from "react-native";

import { SectionListItem } from "@/src/features/library/SectionListItem";
import { buildSectionViews } from "@/src/features/learning/pathWindow";
import {
  useCurrentNodeId,
  useMasteredSections,
} from "@/src/features/learning/usePath";
import { useAllSections } from "@/src/shared/content/hooks";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { space } from "@/src/shared/theme";

export default function Library() {
  const router = useRouter();
  const sections = useAllSections();
  const currentNodeId = useCurrentNodeId();
  const masteredSet = useMasteredSections();

  const views = buildSectionViews(currentNodeId, sections, masteredSet);

  return (
    <>
      <Stack.Screen options={{ title: "Lookup" }} />
      <Screen scroll>
        <View style={{ marginBottom: space.lg }}>
          <Text variant="body" muted>
            Every section in order. Tap one you’ve worked through to re-read the
            theory. Future sections unlock as you progress.
          </Text>
        </View>

        <View style={{ gap: space.sm }}>
          {views.map((view) => (
            <SectionListItem
              key={view.section.id}
              section={view.section}
              status={view.status}
              onPress={() => router.push(`/library/${view.section.id}`)}
            />
          ))}
        </View>
      </Screen>
    </>
  );
}
