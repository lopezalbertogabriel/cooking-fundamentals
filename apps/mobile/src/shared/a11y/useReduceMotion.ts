// React hook for the system "reduce motion" accessibility preference.
//
// Returns `true` if the user has enabled reduce motion (iOS Settings →
// Accessibility → Motion, Android Settings → Accessibility → Remove
// animations). Callers should gate any non-essential animations
// behind this — particularly programmatic `scrollToIndex({animated})`
// calls that move focus around. `FlatList.initialScrollIndex` already
// jumps without animation, so it doesn't need gating.

import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (!cancelled) setReduce(value);
    });
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduce,
    );
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);
  return reduce;
}
