import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS } from '../config';
import { FONTS } from '../fonts';

export interface CaptionCue {
  startFrame: number;
  endFrame: number;
  words: Array<{ text: string; accent?: boolean }>;
}

export const CAPTION_CUES: CaptionCue[] = [
  // Scene 1: 0.35s – 4.2s (frames 21 – 252)
  {
    startFrame: 21,
    endFrame: 125,
    words: [
      { text: 'Meet' },
      { text: 'Reddit Search.', accent: true },
    ],
  },
  {
    startFrame: 126,
    endFrame: 256,
    words: [
      { text: 'Full-stack' },
      { text: 'search', accent: true },
      { text: 'over' },
      { text: 'live' },
      { text: 'Reddit.' },
    ],
  },
  // Scene 2: 4.7s – 8.7s (frames 282 – 522)
  {
    startFrame: 282,
    endFrame: 402,
    words: [
      { text: 'Thousands' },
      { text: 'of' },
      { text: 'threads', accent: true },
      { text: 'every' },
      { text: 'hour.' },
    ],
  },
  {
    startFrame: 403,
    endFrame: 526,
    words: [
      { text: 'Buried' },
      { text: 'in' },
      { text: 'noise,' },
      { text: 'zero' },
      { text: 'signal.', accent: true },
    ],
  },
  // Scene 3: 9.2s – 14.7s (frames 552 – 882)
  {
    startFrame: 552,
    endFrame: 705,
    words: [
      { text: 'Free' },
      { text: 'live' },
      { text: 'ingestion', accent: true },
      { text: 'to' },
      { text: 'Postgres' },
      { text: '&' },
      { text: 'Elasticsearch.' },
    ],
  },
  {
    startFrame: 706,
    endFrame: 886,
    words: [
      { text: 'Ranked' },
      { text: 'by' },
      { text: 'BM25,', accent: true },
      { text: 'log2p,', accent: true },
      { text: 'and' },
      { text: 'recency.' },
    ],
  },
  // Scene 4: 15.25s – 22.1s (frames 915 – 1326)
  {
    startFrame: 915,
    endFrame: 1110,
    words: [
      { text: 'Dual' },
      { text: 'autocomplete:', accent: true },
      { text: 'Prefix Trie' },
      { text: '+' },
      { text: 'Elasticsearch.' },
    ],
  },
  {
    startFrame: 1111,
    endFrame: 1330,
    words: [
      { text: 'Multi-subreddit' },
      { text: 'filters.' },
      { text: 'Zero-upvote', accent: true },
      { text: 'safe.' },
    ],
  },
  // Scene 5: 22.65s – 26.2s (frames 1359 – 1572)
  {
    startFrame: 1359,
    endFrame: 1475,
    words: [
      { text: 'Minutes' },
      { text: 'to' },
      { text: 'milliseconds.', accent: true },
    ],
  },
  {
    startFrame: 1476,
    endFrame: 1578,
    words: [
      { text: '32/32 tests.', accent: true },
      { text: 'Zero' },
      { text: 'API' },
      { text: 'cost.' },
    ],
  },
  // Scene 6: 26.75s – 29.8s (frames 1605 – 1788)
  {
    startFrame: 1605,
    endFrame: 1790,
    words: [
      { text: 'Reddit Search:', accent: true },
      { text: 'live,' },
      { text: 'ranked,' },
      { text: 'open source.' },
    ],
  },
];

/**
 * Synchronized bottom-center voiceover caption pill with word-by-word reveal
 * and Signal Vermilion focal highlights (GitSense reference style).
 */
export const CaptionPill: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cue = CAPTION_CUES.find((c) => frame >= c.startFrame && frame <= c.endFrame);
  if (!cue) return null;

  const localFrame = frame - cue.startFrame;
  const totalLen = Math.max(1, cue.endFrame - cue.startFrame);
  const fadeOut = interpolate(frame, [cue.endFrame - 8, cue.endFrame], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const pillPop = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, mass: 0.65, stiffness: 220 },
  });

  // Reveal words smoothly across the first ~65% of the cue duration
  const revealSpan = Math.max(12, totalLen * 0.62);
  const stepPerWord = revealSpan / Math.max(1, cue.words.length);

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 30,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 120,
        opacity: fadeOut * Math.min(1, pillPop * 1.4),
        transform: `translateY(${(1 - pillPop) * 14}px)`,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 11,
          padding: '13px 30px',
          borderRadius: 999,
          backgroundColor: 'rgba(10, 10, 12, 0.92)',
          border: `1.5px solid ${COLORS.hairlineStrong}`,
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.65)',
          fontFamily: FONTS.sans,
          fontSize: 30,
          fontWeight: 700,
          letterSpacing: '-0.025em',
        }}
      >
        {cue.words.map((w, idx) => {
          const wordStart = idx * stepPerWord;
          const wp = interpolate(localFrame, [wordStart, wordStart + 8], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return (
            <span
              key={idx}
              style={{
                color: w.accent ? COLORS.vermilionBright : COLORS.paper,
                opacity: 0.22 + wp * 0.78,
                transform: `translateY(${(1 - wp) * 5}px)`,
                display: 'inline-block',
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
