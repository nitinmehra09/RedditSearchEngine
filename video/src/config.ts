import { Easing } from 'remotion';

export const VIDEO = {
  width: 1920,
  height: 1080,
  fps: 60,
  durationInFrames: 1800, // 30.0 seconds exact
} as const;

export const SCENES = {
  hook: { start: 0, duration: 270 },       // 0:00.0 – 0:04.5
  noise: { start: 270, duration: 270 },    // 0:04.5 – 0:09.0
  arch: { start: 540, duration: 360 },     // 0:09.0 – 0:15.0
  ui: { start: 900, duration: 450 },       // 0:15.0 – 0:22.5
  payoff: { start: 1350, duration: 240 },  // 0:22.5 – 0:26.5
  finale: { start: 1590, duration: 210 },  // 0:26.5 – 0:30.0
} as const;

/**
 * 60-30-10 Color Theory Swatches (single source of truth across all scenes).
 * - 60% Dominant: Deep obsidian & charcoal blacks (depth & contrast)
 * - 30% Secondary: Crisp white & neutral mineral greys (clarity & Swiss UI)
 * - 10% Accent: Signal Vermilion + crimson shade & warm highlight tint (attention & discordance)
 */
export const COLORS = {
  // 60% Dominant dark shades
  bgVoid: '#09090a',
  bgCharcoal: '#121215',
  bgElevated: '#1a1a1f',
  crimsonDeep: '#2e0907',
  crimsonMid: '#6e1610',

  // 30% Monochrome white & grey tints/tones
  white: '#f8f8f9',
  paper: '#ffffff',
  paperSurface: '#f5f5f7',
  paperBorder: '#e2e2e7',
  inkDark: '#111113',
  mutedLight: '#9898a0',
  mutedDark: '#595960',
  hairlineDark: '#26262c',
  hairlineStrong: '#3b3b44',

  // 10% Focal accent (Signal Vermilion family)
  vermilion: '#d4351c',
  vermilionBright: '#ff4f24',
  vermilionTint: '#ff8a6b',
  vermilionShade: '#7d170b',
} as const;

export const SPRING_ENTRANCE = {
  damping: 14,
  mass: 0.9,
  stiffness: 120,
} as const;

export const SPRING_SNAPPY = {
  damping: 16,
  mass: 0.65,
  stiffness: 200,
} as const;

export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
export const EASE_IN_OUT = Easing.bezier(0.45, 0, 0.55, 1);
export const EASE_IN_EXIT = Easing.bezier(0.55, 0, 1, 0.45);
export const EASE_OVERSHOOT = Easing.bezier(0.34, 1.56, 0.64, 1);

export const COPY = {
  brand: 'Reddit Search',
  eyebrow: 'Full-stack search over live Reddit',
  problemHeadline: 'Thousands of threads.',
  problemSub: 'Zero signal.',
  formula: 'BM25 × log2p(score) × gauss(7d)',
  formulaCaption: 'Preserves 0-upvote fresh posts while rewarding community consensus',
  searchQuery: 'distributed',
  selectedQuery: 'distributed systems',
  stackLine: 'Spring Boot 3.3  ·  PostgreSQL 15  ·  Elasticsearch 8.13  ·  React 19',
  ctaPill: 'Docker Ready  ·  $0 Live Ingestion  ·  32 / 32 Tests Passing',
} as const;
