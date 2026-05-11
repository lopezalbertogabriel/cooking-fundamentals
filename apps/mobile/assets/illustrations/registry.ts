// Static asset registry for section illustrations.
//
// Metro statically resolves every `require('./literal.png')` at bundle
// time — the argument MUST be a string literal (template strings and
// variables will not work). `as const satisfies` keeps the map a typed
// Record while preserving literal keys for IllustrationKey.
//
// Author flow: drop a PNG into this folder, add a require() line below,
// reference the key from content YAML's `illustration:` field. Restart
// Metro with `--clear` after adding new files (hot reload misses new
// require() targets).
//
// Phase 1 ships with an empty registry. RoadmapCard falls back to a
// View placeholder for sections without a matching key. Real
// illustrations land incrementally.

import type { ImageSourcePropType } from "react-native";

export const ILLUSTRATIONS = {
  // Add entries here as PNGs are authored. Example:
  // salt_shaker: require("./salt_shaker.png"),
  // knife: require("./knife.png"),
  // recap: require("./recap.png"),
} as const satisfies Record<string, ImageSourcePropType>;

export type IllustrationKey = keyof typeof ILLUSTRATIONS;

// Returns the asset for `key`, or null when missing / unknown. Callers
// render a placeholder when null (currently a colored circle View;
// swap to a single _fallback.png if a visual fallback is preferred).
export function getIllustration(
  key: string | null | undefined,
): ImageSourcePropType | null {
  if (!key) return null;
  const hit = (ILLUSTRATIONS as Record<string, ImageSourcePropType>)[key];
  if (!hit) {
    if (__DEV__) console.warn(`[illustrations] missing key: ${key}`);
    return null;
  }
  return hit;
}
