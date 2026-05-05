import { Stack } from "expo-router";
import { Pressable, View } from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { Button } from "@/src/shared/ui/Button";
import { Card } from "@/src/shared/ui/Card";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { colors, motion, radius, space } from "@/src/shared/theme";
import { content } from "@/src/shared/content";

// Hidden dev-only screen showcasing UI primitives + a Reanimated smoke
// animation. Reachable from the home screen only when __DEV__ is true.

export default function KitchenSink() {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const pulse = () => {
    scale.value = withSpring(1.15, { damping: 6, stiffness: 180 }, () => {
      scale.value = withTiming(1, { duration: motion.fast });
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: "Kitchen Sink" }} />
      <Screen scroll>
        <Section title="Typography">
          <Text variant="h1">Heading 1</Text>
          <Text variant="h2">Heading 2</Text>
          <Text variant="title">Title</Text>
          <Text variant="body">Body — the workhorse for theory cards.</Text>
          <Text variant="small">Small — for captions and timestamps.</Text>
          <Text variant="body" muted>
            Body, muted — for secondary information.
          </Text>
        </Section>

        <Section title="Cards">
          <Card>
            <Text variant="title">Default card</Text>
            <Text variant="body" muted style={{ marginTop: space.xs }}>
              Bordered, with default padding.
            </Text>
          </Card>
          <View style={{ height: space.md }} />
          <Card bordered={false} style={{ backgroundColor: colors.bgMuted }}>
            <Text variant="title">Borderless card</Text>
            <Text variant="body" muted style={{ marginTop: space.xs }}>
              Useful for soft sections.
            </Text>
          </Card>
        </Section>

        <Section title="Buttons">
          <Button label="Primary" onPress={() => undefined} />
          <View style={{ height: space.sm }} />
          <Button label="Primary, large, full" size="lg" fullWidth onPress={() => undefined} />
          <View style={{ height: space.sm }} />
          <Button label="Secondary" variant="secondary" onPress={() => undefined} />
          <View style={{ height: space.sm }} />
          <Button label="Ghost" variant="ghost" onPress={() => undefined} />
          <View style={{ height: space.sm }} />
          <Button label="Disabled" disabled onPress={() => undefined} />
          <View style={{ height: space.sm }} />
          <Button label="Loading" loading onPress={() => undefined} />
        </Section>

        <Section title="Content bundle">
          <Card>
            <Text variant="body">
              {content.chapters.length} chapter
              {content.chapters.length === 1 ? "" : "s"} ·{" "}
              {content.lessons.length} lesson
              {content.lessons.length === 1 ? "" : "s"} ·{" "}
              {content.concepts.length} concepts ·{" "}
              {content.quizItems.length} quiz items
            </Text>
            {content.lessons[0] ? (
              <Text variant="small" muted style={{ marginTop: space.sm }}>
                First lesson: {content.lessons[0].title}
              </Text>
            ) : null}
            {content.quizItems[0] ? (
              <Text variant="small" muted style={{ marginTop: space.xs }}>
                First quiz item hash: {content.quizItems[0].version_hash}
              </Text>
            ) : null}
          </Card>
        </Section>

        <Section title="Animation smoke">
          <Animated.View entering={FadeInDown.duration(400)}>
            <Card style={{ backgroundColor: colors.bgMuted, borderWidth: 0 }}>
              <Text variant="body">
                This card entered with a FadeInDown on mount. Reanimated 4 is wired.
              </Text>
            </Card>
          </Animated.View>
          <View style={{ height: space.md }} />
          <Pressable onPress={pulse} accessibilityRole="button">
            <Animated.View
              style={[
                {
                  alignItems: "center",
                  justifyContent: "center",
                  height: 80,
                  borderRadius: radius.lg,
                  backgroundColor: colors.primary,
                },
                animatedStyle,
              ]}
            >
              <Text style={{ color: colors.primaryFg }} weight="600">
                Tap me to pulse
              </Text>
            </Animated.View>
          </Pressable>
        </Section>
      </Screen>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: space.xxl }}>
      <Text variant="title" style={{ marginBottom: space.md }}>
        {title}
      </Text>
      {children}
    </View>
  );
}
