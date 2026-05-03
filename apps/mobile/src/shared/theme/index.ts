// Design tokens for the app. Single light theme in v1; dark theme returns
// in Phase 7 (polish). Keep this file token-only — no components, no logic.

export const colors = {
  bg: "#ffffff",
  bgMuted: "#f6f6f7",
  fg: "#111111",
  fgMuted: "#6b7280",
  primary: "#1a73e8",
  primaryFg: "#ffffff",
  success: "#16a34a",
  danger: "#dc2626",
  border: "#e5e7eb",
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  full: 9999,
} as const;

// Type ramp. Each entry has size + lineHeight; weight is applied per-variant
// in the Text primitive.
export const type = {
  small: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 16, lineHeight: 24 },
  title: { fontSize: 20, lineHeight: 28 },
  h2: { fontSize: 24, lineHeight: 32 },
  h1: { fontSize: 32, lineHeight: 40 },
} as const;

// Motion tokens. Durations in ms.
export const motion = {
  fast: 150,
  normal: 250,
  slow: 400,
} as const;

export type ColorToken = keyof typeof colors;
export type SpaceToken = keyof typeof space;
export type RadiusToken = keyof typeof radius;
export type TypeToken = keyof typeof type;
