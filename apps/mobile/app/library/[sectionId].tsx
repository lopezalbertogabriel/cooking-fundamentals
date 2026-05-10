// Read-only theory replay. Reuses the same TheoryNode component the
// session route uses, but with onDone wired to router.back — no path
// advance, no DB write, no mastery side effect.
//
// If a future section's id somehow gets routed here (deep link, stale
// link, etc.), we redirect back to the lookup index. The list itself
// never produces those URLs.

import { Redirect, Stack, useLocalSearchParams, useRouter } from "expo-router";

import { buildSectionViews } from "@/src/features/learning/pathWindow";
import {
  useCurrentNodeId,
  useMasteredSections,
} from "@/src/features/learning/usePath";
import { TheoryNode } from "@/src/features/session/TheoryNode";
import { useAllSections, useSection } from "@/src/shared/content/hooks";
import { Screen } from "@/src/shared/ui/Screen";

export default function LibrarySection() {
  const router = useRouter();
  const { sectionId } = useLocalSearchParams<{ sectionId: string }>();
  const section = useSection(sectionId);

  const sections = useAllSections();
  const currentNodeId = useCurrentNodeId();
  const masteredSet = useMasteredSections();

  if (!section) return <Redirect href="/library" />;

  // Refuse to render theory for a future-locked section. The list
  // shouldn't produce these URLs, but a deep link or stale state
  // might.
  const view = buildSectionViews(currentNodeId, sections, masteredSet).find(
    (v) => v.section.id === section.id,
  );
  if (view?.status === "locked") return <Redirect href="/library" />;

  return (
    <>
      <Stack.Screen options={{ title: section.title }} />
      <Screen scroll>
        <TheoryNode section={section} onDone={() => router.back()} />
      </Screen>
    </>
  );
}
