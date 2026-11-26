import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Camera } from '../components/Camera';
import { ExtrudedWordmark } from '../components/ExtrudedWordmark';
import { HangingMascot3D } from '../components/HangingMascot3D';
import { COLORS, COPY, EASE_IN_EXIT, EASE_OUT, SCENES, SPRING_ENTRANCE } from '../config';
import { FONTS } from '../fonts';

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const duration = SCENES.hook.duration;

  // Hanging 3D mascot drops with spring overshoot
  const dropProgress = spring({
    frame: frame - 6,
    fps,
    config: { damping: 12, mass: 1.0, stiffness: 95 },
  });

  // Realistic damped pendulum swing + perpetual subtle micro-sway
  const t = Math.max(0, (frame - 6) / fps);
  const swingDeg =
    Math.sin(t * 2.9) * Math.exp(-t * 0.55) * 14 + Math.sin(t * 1.15) * 1.6;
  const lightOffsetX = Math.sin((swingDeg * Math.PI) / 180) * 355;

  // Giant extruded wordmark rises with smooth ease-out
  const wordmarkReveal = interpolate(frame, [26, 72], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  // Top micro-nav and bottom eyebrow stagger in cleanly
  const topFade = interpolate(frame, [10, 42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });
  const subProgress = spring({
    frame: frame - 72,
    fps,
    config: SPRING_ENTRANCE,
  });

  // Slow continuous camera push-in (Golden Rule: nothing ever stops)
  const camScale = interpolate(frame, [0, duration], [1.0, 1.065], {
    extrapolateRight: 'clamp',
  });

  // Faster exit fade/zoom at the end (~18 frames, ease-in)
  const exitOpacity = interpolate(frame, [duration - 18, duration], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_IN_EXIT,
  });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgVoid, opacity: exitOpacity }}>
      {/* Atmospheric crimson-obsidian vignette matching the 3D reference */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 68% 62% at 50% 44%, rgba(125, 22, 12, 0.42) 0%, rgba(46, 9, 7, 0.24) 44%, rgba(9, 9, 10, 1) 82%)',
        }}
      />

      <Camera scale={camScale}>
        {/* Minimal top reference-style links inside 5% safe zone */}
        <div
          style={{
            position: 'absolute',
            top: 56,
            left: 120,
            right: 120,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontFamily: FONTS.mono,
            fontSize: 15,
            letterSpacing: '0.02em',
            color: COLORS.mutedLight,
            opacity: topFade,
          }}
        >
          <span>r/programming · r/java</span>
          <span style={{ color: COLORS.vermilionTint }}>
            {COPY.eyebrow} →
          </span>
          <span>r/springboot · r/elasticsearch</span>
        </div>

        {/* Glossy 3D Hanging Search-Bot Mascot on wire starting cleanly beneath top label */}
        <HangingMascot3D
          dropProgress={dropProgress}
          swingDeg={swingDeg}
          wireTop={88}
          wireLength={250}
          scale={1.08}
        />

        {/* Giant 3D Long-Extruded Editorial Serif Wordmark */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 495,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <ExtrudedWordmark
            text={COPY.brand}
            lightOffsetX={lightOffsetX}
            revealProgress={wordmarkReveal}
            fontSize={192}
          />
        </div>

        {/* Crisp sub-line anchored cleanly above bottom caption pill */}
        <div
          style={{
            position: 'absolute',
            bottom: 128,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            opacity: subProgress,
            transform: `translateY(${(1 - subProgress) * 18}px)`,
          }}
        >
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 16,
              color: COLORS.mutedLight,
              padding: '10px 22px',
              borderRadius: 4,
              border: `1px solid ${COLORS.hairlineStrong}`,
              backgroundColor: 'rgba(18, 18, 21, 0.85)',
              letterSpacing: '0.03em',
            }}
          >
            {COPY.stackLine}
          </div>
        </div>
      </Camera>
    </AbsoluteFill>
  );
};
