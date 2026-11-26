import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Camera } from '../components/Camera';
import { Counter } from '../components/Counter';
import { Sticker } from '../components/Sticker';
import { COLORS, EASE_IN_EXIT, EASE_OUT, SCENES, SPRING_ENTRANCE } from '../config';
import { FONTS } from '../fonts';

const PILLS = [
  '32 / 32 Tests Passing',
  'Dual Autocomplete (Trie + ES)',
  '$0 Live Public Archive',
];

export const Scene5Payoff: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const duration = SCENES.payoff.duration;

  const headIn = spring({ frame: frame - 4, fps, config: SPRING_ENTRANCE });
  const leftCard = spring({ frame: frame - 16, fps, config: SPRING_ENTRANCE });
  const rightCard = spring({ frame: frame - 26, fps, config: SPRING_ENTRANCE });

  // Animated diagonal Signal Vermilion slash across "15 min"
  const slashProgress = interpolate(frame, [48, 72], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });

  const camScale = interpolate(frame, [0, duration], [0.985, 1.04], {
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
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
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${COLORS.hairlineStrong} 1px, transparent 1px)`,
          backgroundSize: '36px 36px',
          opacity: 0.2,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 58% 52% at 62% 52%, rgba(212, 53, 28, 0.22) 0%, rgba(9, 9, 10, 0) 70%)',
        }}
      />

      <Camera scale={camScale}>
        {/* Bold 2-color Headline (GitSense Before/After Payoff rhythm) */}
        <div
          style={{
            position: 'absolute',
            top: 112,
            left: 120,
            right: 120,
            textAlign: 'center',
            opacity: headIn,
            transform: `translateY(${(1 - headIn) * 26}px)`,
          }}
        >
          <div
            style={{
              fontFamily: FONTS.sans,
              fontSize: 78,
              fontWeight: 700,
              letterSpacing: '-0.04em',
              lineHeight: 1.04,
            }}
          >
            <span style={{ color: COLORS.white }}>Zero </span>
            <span style={{ color: COLORS.vermilionBright }}>digging.</span>
          </div>
        </div>

        {/* Before vs With Reddit Search 3D Comparison Cards */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 472,
            transform: 'translate(-50%, -50%)',
            display: 'flex',
            alignItems: 'stretch',
            gap: 44,
          }}
        >
          {/* BEFORE Card with animated diagonal vermilion slash */}
          <div
            style={{
              width: 520,
              height: 300,
              padding: '38px 42px',
              borderRadius: 16,
              backgroundColor: COLORS.bgCharcoal,
              border: `1.5px solid ${COLORS.hairlineStrong}`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
              opacity: leftCard,
              transform: `translateY(${(1 - leftCard) * 40}px)`,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 15,
                letterSpacing: '0.12em',
                color: COLORS.mutedLight,
              }}
            >
              BEFORE
            </span>
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <div
                style={{
                  fontFamily: FONTS.sans,
                  fontSize: 96,
                  fontWeight: 700,
                  letterSpacing: '-0.04em',
                  color: '#52525b',
                  lineHeight: 1,
                }}
              >
                15 min
              </div>
              {/* Animated Signal Vermilion strike-through */}
              <svg
                width="360"
                height="110"
                viewBox="0 0 360 110"
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  pointerEvents: 'none',
                }}
              >
                <line
                  x1="12"
                  y1="78"
                  x2={12 + 336 * slashProgress}
                  y2={78 - 46 * slashProgress}
                  stroke={COLORS.vermilionBright}
                  strokeWidth="10"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <span style={{ fontFamily: FONTS.sans, fontSize: 18, color: COLORS.mutedLight }}>
              scrolling unranked subreddit threads
            </span>
          </div>

          {/* WITH REDDIT SEARCH Card */}
          <div
            style={{
              position: 'relative',
              width: 520,
              height: 300,
              padding: '38px 42px',
              borderRadius: 16,
              backgroundColor: COLORS.bgCharcoal,
              border: `2px solid ${COLORS.vermilionBright}`,
              boxShadow: '0 26px 68px rgba(212, 53, 28, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
              opacity: rightCard,
              transform: `translateY(${(1 - rightCard) * 40}px)`,
            }}
          >
            <Sticker
              text="9/9 Phases Shipped"
              startFrame={88}
              rotate={3.5}
              variant="white"
              style={{ position: 'absolute', top: -22, right: -18 }}
            />
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 15,
                letterSpacing: '0.12em',
                color: COLORS.vermilionBright,
                fontWeight: 600,
              }}
            >
              WITH REDDIT SEARCH
            </span>
            <div
              style={{
                fontFamily: FONTS.sans,
                fontSize: 96,
                fontWeight: 700,
                letterSpacing: '-0.04em',
                lineHeight: 1,
                display: 'flex',
                alignItems: 'baseline',
                gap: 8,
              }}
            >
              <Counter
                from={180}
                to={20}
                startFrame={30}
                durationFrames={60}
                prefix="<"
                formatCommas={false}
                style={{ color: COLORS.paper }}
              />
              <span style={{ fontSize: 42, color: COLORS.vermilionBright, fontFamily: FONTS.mono }}>
                ms
              </span>
            </div>
            <span style={{ fontFamily: FONTS.sans, fontSize: 18, color: COLORS.white }}>
              one query, hybrid-ranked results
            </span>
          </div>
        </div>

        {/* Three Checkmark Feature Pills */}
        <div
          style={{
            position: 'absolute',
            bottom: 185,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            gap: 22,
          }}
        >
          {PILLS.map((label, idx) => {
            const p = spring({
              frame: frame - (76 + idx * 8),
              fps,
              config: { damping: 13, mass: 0.75, stiffness: 165 },
            });
            return (
              <div
                key={label}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '13px 24px',
                  borderRadius: 999,
                  backgroundColor: COLORS.bgCharcoal,
                  border: `1.5px solid ${COLORS.hairlineStrong}`,
                  fontFamily: FONTS.sans,
                  fontSize: 18,
                  fontWeight: 600,
                  color: COLORS.white,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 20}px) scale(${0.92 + p * 0.08})`,
                }}
              >
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    backgroundColor: COLORS.vermilionBright,
                    color: COLORS.paper,
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  ✓
                </span>
                <span>{label}</span>
              </div>
            );
          })}
        </div>
      </Camera>
    </AbsoluteFill>
  );
};
