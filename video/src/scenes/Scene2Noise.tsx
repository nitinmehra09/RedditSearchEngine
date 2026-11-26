import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Camera } from '../components/Camera';
import { Counter } from '../components/Counter';
import { COLORS, COPY, EASE_IN_EXIT, EASE_OUT, SCENES, SPRING_ENTRANCE } from '../config';
import { FONTS } from '../fonts';

interface NoiseCardData {
  sub: string;
  title: string;
  score: string;
  age: string;
  x: number;
  y: number;
  rotZ: number;
  rotX: number;
  rotY: number;
  delay: number;
  highlight?: boolean;
}

const NOISE_CARDS: NoiseCardData[] = [
  { sub: 'r/programming', title: 'Why does every search engine need BM25 + recency?', score: '0 upvotes', age: '3m ago', x: -390, y: 12, rotZ: -5, rotX: 16, rotY: 12, delay: 14 },
  { sub: 'r/java', title: 'Virtual threads JDBC pool contention in production', score: '14 upvotes', age: '19m ago', x: 340, y: -10, rotZ: 4.5, rotX: 14, rotY: -10, delay: 19 },
  { sub: 'r/springboot', title: 'Help: Spring Data ES NativeQuery syntax error 400', score: '1 upvote', age: '42m ago', x: -120, y: 125, rotZ: -2.2, rotX: 18, rotY: 6, delay: 24 },
  { sub: 'r/elasticsearch', title: 'log1p(0) zeroes out BM25 score under Multiply mode', score: '0 upvotes', age: '1h ago', x: 180, y: 150, rotZ: 3.1, rotX: 15, rotY: -8, delay: 29, highlight: true },
  { sub: 'r/programming', title: 'Next.js 1,553 unreviewed PRs — full breakdown', score: '122 upvotes', age: '6h ago', x: -420, y: 190, rotZ: 3.8, rotX: 12, rotY: 10, delay: 34 },
  { sub: 'r/java', title: 'Benchmarking Spring Boot vs Quarkus on 512 MiB RAM', score: '42 upvotes', age: '1d ago', x: 400, y: 185, rotZ: -4.2, rotX: 16, rotY: -12, delay: 39 },
  { sub: 'r/springboot', title: 'Rate limit 429 retry loops with exponential backoff', score: '0 upvotes', age: '8m ago', x: 10, y: 38, rotZ: 1.5, rotX: 10, rotY: -4, delay: 44 },
];

export const Scene2Noise: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const duration = SCENES.noise.duration;

  const h1 = spring({ frame: frame - 4, fps, config: SPRING_ENTRANCE });
  const h2 = spring({ frame: frame - 16, fps, config: SPRING_ENTRANCE });
  const counterIn = spring({ frame: frame - 10, fps, config: SPRING_ENTRANCE });

  // Easy-ease pull-back so the cluttered pile expands smoothly
  const camScale = interpolate(frame, [0, duration], [1.05, 0.985], {
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });
  const camX = interpolate(frame, [0, duration], [-18, 16], {
    extrapolateRight: 'clamp',
  });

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
      {/* Subtle 3D architectural grid lines */}
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${COLORS.hairlineDark} 1px, transparent 1px), linear-gradient(90deg, ${COLORS.hairlineDark} 1px, transparent 1px)`,
          backgroundSize: '96px 96px',
          opacity: 0.25,
        }}
      />

      <Camera scale={camScale} x={camX}>
        {/* Top Row: Kinetic Headline left + Live Counter right (well inside 5% safe zones) */}
        <div
          style={{
            position: 'absolute',
            top: 96,
            left: 128,
            right: 128,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div
              style={{
                fontFamily: FONTS.sans,
                fontSize: 64,
                fontWeight: 600,
                letterSpacing: '-0.035em',
                lineHeight: 1.04,
                color: COLORS.white,
                opacity: h1,
                transform: `translateY(${(1 - h1) * 28}px)`,
              }}
            >
              {COPY.problemHeadline}
            </div>
            <div
              style={{
                fontFamily: FONTS.serif,
                fontSize: 68,
                fontWeight: 600,
                letterSpacing: '-0.02em',
                lineHeight: 1.04,
                color: COLORS.vermilionBright,
                opacity: h2,
                transform: `translateY(${(1 - h2) * 28}px)`,
              }}
            >
              {COPY.problemSub}
            </div>
          </div>

          {/* Unranked thread counter (rolls over 65 frames ease-out) */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              padding: '20px 28px',
              borderRadius: 6,
              backgroundColor: COLORS.bgCharcoal,
              border: `1px solid ${COLORS.hairlineStrong}`,
              opacity: counterIn,
              transform: `translateY(${(1 - counterIn) * 20}px)`,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 13,
                color: COLORS.mutedLight,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
              }}
            >
              Unranked Feed
            </span>
            <Counter
              from={0}
              to={1240}
              startFrame={16}
              durationFrames={65}
              suffix="+"
              style={{
                fontFamily: FONTS.mono,
                fontSize: 52,
                fontWeight: 600,
                color: COLORS.white,
                lineHeight: 1.15,
              }}
            />
            <span style={{ fontFamily: FONTS.mono, fontSize: 13, color: COLORS.vermilionTint }}>
              posts buried across 4 subreddits
            </span>
          </div>
        </div>

        {/* Center-Lower 3D Perspective Stack of Noisy Thread Cards */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 560,
            transformStyle: 'preserve-3d',
            perspective: 1400,
          }}
        >
          {NOISE_CARDS.map((card, i) => {
            const p = spring({
              frame: frame - card.delay,
              fps,
              config: { damping: 13, mass: 0.85, stiffness: 135 },
            });
            const driftY = Math.sin((frame + i * 25) / 28) * 5;
            const dropOffset = (1 - p) * -220;

            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: card.x - 245,
                  top: card.y - 72 + dropOffset + driftY,
                  width: 490,
                  padding: '22px 26px',
                  borderRadius: 6,
                  backgroundColor: card.highlight ? '#1d1212' : COLORS.bgCharcoal,
                  border: `1px solid ${card.highlight ? COLORS.vermilion : COLORS.hairlineStrong}`,
                  boxShadow: card.highlight
                    ? '0 24px 48px rgba(0,0,0,0.75), 0 0 28px rgba(212,53,28,0.22)'
                    : '0 24px 48px rgba(0,0,0,0.68)',
                  opacity: p,
                  transform: `rotateX(${card.rotX}deg) rotateY(${card.rotY}deg) rotateZ(${card.rotZ}deg) scale(${0.86 + p * 0.14})`,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    marginBottom: 10,
                  }}
                >
                  <span style={{ color: COLORS.vermilionBright, fontWeight: 500 }}>{card.sub}</span>
                  <span style={{ color: COLORS.mutedLight }}>
                    {card.score} · {card.age}
                  </span>
                </div>
                <div
                  style={{
                    fontFamily: FONTS.sans,
                    fontSize: 20,
                    fontWeight: 500,
                    lineHeight: 1.32,
                    color: COLORS.white,
                  }}
                >
                  {card.title}
                </div>
              </div>
            );
          })}
        </div>
      </Camera>
    </AbsoluteFill>
  );
};
