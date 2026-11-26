import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Camera } from '../components/Camera';
import { ExtrudedWordmark } from '../components/ExtrudedWordmark';
import { HangingMascot3D } from '../components/HangingMascot3D';
import { Sticker } from '../components/Sticker';
import { COLORS, COPY, EASE_OUT, SCENES, SPRING_ENTRANCE } from '../config';
import { FONTS } from '../fonts';

const STACK_STICKERS: Array<{ label: string; rotate: number; variant: 'white' | 'vermilion' | 'dark' }> = [
  { label: 'Java 17', rotate: -2.8, variant: 'white' },
  { label: 'Spring Boot 3.3', rotate: 2.2, variant: 'vermilion' },
  { label: 'PostgreSQL 15', rotate: -1.8, variant: 'dark' },
  { label: 'Elasticsearch 8.13', rotate: 2.6, variant: 'white' },
  { label: 'React 19', rotate: -2.4, variant: 'vermilion' },
];

export const Scene6Finale: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const duration = SCENES.finale.duration;

  const enterOpacity = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: 'clamp' });

  const dropProgress = spring({
    frame: frame - 4,
    fps,
    config: { damping: 13, mass: 1.0, stiffness: 108 },
  });

  const t = Math.max(0, (frame - 4) / fps);
  const swingDeg =
    Math.sin(t * 2.6) * Math.exp(-t * 0.65) * 10 + Math.sin(t * 1.1) * 1.3;
  const lightOffsetX = Math.sin((swingDeg * Math.PI) / 180) * 260;

  const wordmarkReveal = interpolate(frame, [12, 48], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const ctaIn = spring({ frame: frame - 56, fps, config: SPRING_ENTRANCE });
  const creditIn = spring({ frame: frame - 68, fps, config: SPRING_ENTRANCE });

  const camScale = interpolate(frame, [0, duration], [1.0, 1.05], {
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgVoid, opacity: enterOpacity }}>
      {/* Dramatic Backdoor crimson-obsidian spotlight halo */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 68% 64% at 50% 36%, rgba(146, 26, 14, 0.48) 0%, rgba(44, 8, 7, 0.25) 45%, rgba(9, 9, 10, 1) 82%)',
        }}
      />

      <Camera scale={camScale}>
        {/* Glossy 3D Hanging Search-Bot Mascot */}
        <HangingMascot3D
          dropProgress={dropProgress}
          swingDeg={swingDeg}
          wireTop={0}
          wireLength={205}
          scale={1.0}
        />

        {/* Giant Pure-SVG 3D Extruded "Reddit Search" Wordmark */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 345,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <ExtrudedWordmark
            text={COPY.brand}
            lightOffsetX={lightOffsetX}
            revealProgress={wordmarkReveal}
            fontSize={182}
          />
        </div>

        {/* Tilted Tech-Stack Sticker Row + GitHub CTA + Author Attribution */}
        <div
          style={{
            position: 'absolute',
            bottom: 138,
            left: 0,
            right: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 24,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {STACK_STICKERS.map((st, idx) => (
              <Sticker
                key={st.label}
                text={st.label}
                startFrame={36 + idx * 5}
                rotate={st.rotate}
                variant={st.variant}
                style={{ fontSize: 16, padding: '8px 18px' }}
              />
            ))}
          </div>

          <div
            style={{
              fontFamily: FONTS.sans,
              fontSize: 22,
              fontWeight: 700,
              color: COLORS.paper,
              backgroundColor: COLORS.vermilionBright,
              padding: '15px 38px',
              borderRadius: 999,
              boxShadow: '0 18px 42px rgba(255, 79, 36, 0.42)',
              opacity: ctaIn,
              transform: `translateY(${(1 - ctaIn) * 18}px)`,
            }}
          >
            github.com/nitinmehra09 →
          </div>

          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 15,
              color: COLORS.mutedLight,
              opacity: creditIn,
            }}
          >
            nitinmehra.tech · Built by Nitin Mehra
          </div>
        </div>
      </Camera>
    </AbsoluteFill>
  );
};
