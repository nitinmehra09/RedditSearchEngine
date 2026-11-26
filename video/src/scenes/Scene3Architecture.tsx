import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Camera } from '../components/Camera';
import { Counter } from '../components/Counter';
import { Sticker } from '../components/Sticker';
import { COLORS, COPY, EASE_IN_EXIT, EASE_IN_OUT, EASE_OUT, SCENES, SPRING_ENTRANCE } from '../config';
import { FONTS } from '../fonts';

interface PipelineNode {
  step: string;
  title: string;
  tech: string;
  detail: string;
  accent?: boolean;
}

const NODES: PipelineNode[] = [
  {
    step: '01',
    title: 'Live Fetch',
    tech: 'Arctic Shift · OAuth2',
    detail: '$0 archive + 429 retry',
  },
  {
    step: '02',
    title: 'Spring Core',
    tech: 'Spring Boot 3.3',
    detail: 'RestClient · @Scheduled',
  },
  {
    step: '03',
    title: 'Upsert Store',
    tech: 'PostgreSQL 15',
    detail: 'ON CONFLICT DO UPDATE',
  },
  {
    step: '04',
    title: 'Search Index',
    tech: 'Elasticsearch 8.13',
    detail: 'search_as_you_type · Trie',
    accent: true,
  },
];

export const Scene3Architecture: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const duration = SCENES.arch.duration;

  const winIn = spring({ frame: frame - 4, fps, config: SPRING_ENTRANCE });
  const formulaIn = spring({ frame: frame - 120, fps, config: SPRING_ENTRANCE });

  // Live animated indexing progress bar (0% -> 100%)
  const barProgress = interpolate(frame, [26, 210], [0.06, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const camX = interpolate(frame, [20, 260], [32, -26], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_IN_OUT,
  });
  const camScale = interpolate(frame, [0, duration], [0.99, 1.04], {
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const activeFactor = frame < 185 ? 0 : frame < 245 ? 1 : 2;
  const pulse = (frame % 64) / 64;

  const enterOpacity = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: 'clamp' });
  const exitOpacity = interpolate(frame, [duration - 16, duration], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_IN_EXIT,
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgVoid,
        opacity: enterOpacity * exitOpacity,
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${COLORS.hairlineStrong} 1px, transparent 1px)`,
          backgroundSize: '36px 36px',
          opacity: 0.22,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 65% 52% at 50% 48%, rgba(212, 53, 28, 0.16) 0%, rgba(9, 9, 10, 0) 70%)',
        }}
      />

      <Camera x={camX} scale={camScale}>
        {/* macOS-style dark obsidian Indexing Pipeline Window (GitSense energy + 3-color palette) */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '46%',
            width: 1520,
            transform: `translate(-50%, -50%) translateY(${(1 - winIn) * 38}px)`,
            opacity: winIn,
            borderRadius: 14,
            backgroundColor: COLORS.bgCharcoal,
            border: `1.5px solid ${COLORS.hairlineStrong}`,
            boxShadow: '0 38px 90px rgba(0, 0, 0, 0.85)',
            overflow: 'visible',
          }}
        >
          {/* Floating tilted stickers popping on top of the pipeline */}
          <Sticker
            text="$0 Public Archive"
            startFrame={48}
            rotate={-3.5}
            variant="white"
            style={{ position: 'absolute', top: -24, right: 64 }}
          />
          <Sticker
            text="BM25 × log2p × gauss"
            startFrame={140}
            rotate={2.8}
            variant="vermilion"
            style={{ position: 'absolute', bottom: -22, right: 92 }}
          />

          {/* Window Chrome Bar */}
          <div
            style={{
              height: 48,
              padding: '0 22px',
              borderBottom: `1px solid ${COLORS.hairlineDark}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', gap: 9 }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#ff5f56' }} />
              <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#ffbd2e' }} />
              <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#27c93f' }} />
            </div>
            <span style={{ fontFamily: FONTS.mono, fontSize: 13, color: COLORS.mutedLight }}>
              reddit-search-engine · ingestion-pipeline
            </span>
            <span style={{ fontFamily: FONTS.mono, fontSize: 13, color: COLORS.vermilionBright }}>
              ● live sync
            </span>
          </div>

          <div style={{ padding: '32px 44px 38px' }}>
            {/* Window Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 30 }}>
              <div>
                <div
                  style={{
                    fontFamily: FONTS.sans,
                    fontSize: 38,
                    fontWeight: 700,
                    letterSpacing: '-0.03em',
                    color: COLORS.white,
                  }}
                >
                  Indexing live subreddits
                </div>
                <div style={{ fontFamily: FONTS.mono, fontSize: 15, color: COLORS.vermilionTint, marginTop: 4 }}>
                  fetch &gt; upsert &gt; analyze &gt; rank
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontFamily: FONTS.mono, fontSize: 12, color: COLORS.mutedLight, letterSpacing: '0.08em' }}>
                  POSTS INDEXED
                </div>
                <Counter
                  from={0}
                  to={121}
                  startFrame={26}
                  durationFrames={170}
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 44,
                    fontWeight: 700,
                    color: COLORS.white,
                    lineHeight: 1.05,
                  }}
                />
              </div>
            </div>

            {/* 4 3D Pipeline Stage Cards + Animated Vermilion Data Pulses */}
            <div
              style={{
                position: 'relative',
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: 28,
                marginBottom: 32,
              }}
            >
              <svg
                width="1432"
                height="40"
                viewBox="0 0 1432 40"
                style={{
                  position: 'absolute',
                  left: 0,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  zIndex: 0,
                }}
              >
                <line
                  x1="120"
                  y1="20"
                  x2="1310"
                  y2="20"
                  stroke={COLORS.hairlineStrong}
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                />
                {[0, 0.33, 0.66].map((off, idx) => {
                  const p = (pulse + off) % 1;
                  const cx = 120 + p * 1190;
                  return (
                    <g key={idx}>
                      <circle cx={cx} cy={20} r={13} fill={COLORS.vermilionBright} opacity={0.25} />
                      <circle cx={cx} cy={20} r={5.5} fill={COLORS.vermilionBright} />
                    </g>
                  );
                })}
              </svg>

              {NODES.map((node, idx) => {
                const p = spring({
                  frame: frame - (16 + idx * 8),
                  fps,
                  config: { damping: 14, mass: 0.85, stiffness: 140 },
                });
                const isLit = pulse * 4 >= idx && pulse * 4 < idx + 1.2;

                return (
                  <div
                    key={node.step}
                    style={{
                      position: 'relative',
                      zIndex: 2,
                      padding: '24px 22px',
                      borderRadius: 10,
                      backgroundColor: COLORS.bgVoid,
                      border: `1.5px solid ${node.accent || isLit ? COLORS.vermilionBright : COLORS.hairlineStrong}`,
                      boxShadow:
                        node.accent || isLit
                          ? '0 16px 36px rgba(212, 53, 28, 0.22)'
                          : '0 16px 32px rgba(0, 0, 0, 0.6)',
                      opacity: p,
                      transform: `translateY(${(1 - p) * 32}px)`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontFamily: FONTS.mono,
                        fontSize: 12,
                        color: COLORS.vermilionBright,
                        fontWeight: 600,
                      }}
                    >
                      <span>STAGE {node.step}</span>
                      <span>●</span>
                    </div>
                    <div style={{ fontFamily: FONTS.sans, fontSize: 23, fontWeight: 700, color: COLORS.white }}>
                      {node.title}
                    </div>
                    <div style={{ fontFamily: FONTS.mono, fontSize: 14, color: COLORS.vermilionTint }}>
                      {node.tech}
                    </div>
                    <div
                      style={{
                        fontFamily: FONTS.sans,
                        fontSize: 14,
                        color: COLORS.mutedLight,
                        paddingTop: 8,
                        borderTop: `1px solid ${COLORS.hairlineDark}`,
                      }}
                    >
                      {node.detail}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Progress Bar */}
            <div style={{ marginBottom: 26 }}>
              <div
                style={{
                  height: 10,
                  borderRadius: 999,
                  backgroundColor: COLORS.hairlineDark,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${Math.round(barProgress * 100)}%`,
                    background: `linear-gradient(90deg, ${COLORS.vermilion}, ${COLORS.vermilionBright})`,
                    borderRadius: 999,
                  }}
                />
              </div>
            </div>

            {/* Ranking Equation Footer Strip */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '18px 26px',
                borderRadius: 8,
                backgroundColor: COLORS.bgVoid,
                border: `1px solid ${COLORS.hairlineStrong}`,
                opacity: formulaIn,
                transform: `translateY(${(1 - formulaIn) * 18}px)`,
              }}
            >
              <div style={{ fontFamily: FONTS.mono, fontSize: 24, fontWeight: 600, display: 'flex', gap: 14 }}>
                <span style={{ color: activeFactor === 0 ? COLORS.vermilionBright : COLORS.white }}>
                  BM25(title^3, body)
                </span>
                <span style={{ color: COLORS.mutedLight }}>×</span>
                <span style={{ color: activeFactor === 1 ? COLORS.vermilionBright : COLORS.white }}>
                  log2p(score)
                </span>
                <span style={{ color: COLORS.mutedLight }}>×</span>
                <span style={{ color: activeFactor === 2 ? COLORS.vermilionBright : COLORS.white }}>
                  gauss(7d)
                </span>
              </div>
              <span style={{ fontFamily: FONTS.sans, fontSize: 15, color: COLORS.mutedLight }}>
                {COPY.formulaCaption}
              </span>
            </div>
          </div>
        </div>
      </Camera>
    </AbsoluteFill>
  );
};
