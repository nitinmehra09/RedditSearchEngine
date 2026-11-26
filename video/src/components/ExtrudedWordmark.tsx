import React, { useId } from 'react';
import { FONTS } from '../fonts';

interface ExtrudedWordmarkProps {
  text: string;
  /** Light source horizontal offset in px relative to center (tracks swinging 3D mascot) */
  lightOffsetX: number;
  /** Reveal progress 0..1 */
  revealProgress: number;
  fontSize?: number;
}

const EXTRUSION_STEPS = 28;

/**
 * Giant editorial serif wordmark ("Reddit Search") rendered as pure SVG <text> with
 * an SVG <radialGradient> fill and 28 radial perspective shadow-extrusion layers.
 *
 * Pure SVG <text> avoids CSS background-clip:text completely, preventing Chromium's
 * compositor bug that can paint an unclipped solid gradient rectangle during opacity/3D animations.
 */
export const ExtrudedWordmark: React.FC<ExtrudedWordmarkProps> = ({
  text,
  lightOffsetX,
  revealProgress,
  fontSize = 188,
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `wordmark-grad-${uid}`;
  const shadowDirX = -lightOffsetX * 0.45;
  const cxPercent = Math.max(20, Math.min(80, 50 + lightOffsetX * 0.14));

  return (
    <div
      style={{
        position: 'relative',
        width: 1760,
        height: 400,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        userSelect: 'none',
        opacity: revealProgress,
        transform: `translateY(${(1 - revealProgress) * 32}px)`,
      }}
    >
      <svg
        width="1760"
        height="400"
        viewBox="0 0 1760 400"
        style={{ overflow: 'visible' }}
      >
        <defs>
          <radialGradient
            id={gradId}
            cx={`${cxPercent}%`}
            cy="8%"
            r="68%"
            fx={`${cxPercent}%`}
            fy="4%"
          >
            <stop offset="0%" stopColor="#f7e3dd" />
            <stop offset="28%" stopColor="#d45c4b" />
            <stop offset="65%" stopColor="#8f2c23" />
            <stop offset="100%" stopColor="#46130f" />
          </radialGradient>
        </defs>

        {/* 28 stacked 3D extruded cast shadow beams projecting away from the hanging 3D mascot */}
        {Array.from({ length: EXTRUSION_STEPS }).map((_, idx) => {
          const depth = (EXTRUSION_STEPS - idx) / EXTRUSION_STEPS;
          const scaleX = 1 + depth * 0.14;
          const scaleY = 1 + depth * 0.44;
          const tx = shadowDirX * depth * 1.35;
          const ty = depth * 126;
          const op = 0.04 + (1 - depth) * 0.24;

          return (
            <g
              key={idx}
              opacity={op}
              transform={`translate(880, 182) translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)}) translate(-880, -182)`}
            >
              <text
                x="880"
                y="182"
                textAnchor="middle"
                fontFamily={FONTS.serif}
                fontWeight={600}
                fontSize={fontSize}
                letterSpacing="-0.025em"
                fill="#040202"
              >
                {text}
              </text>
            </g>
          );
        })}

        {/* Crisp lit foreground serif glyph face — true vector outline fill, never a box */}
        <text
          x="880"
          y="182"
          textAnchor="middle"
          fontFamily={FONTS.serif}
          fontWeight={600}
          fontSize={fontSize}
          letterSpacing="-0.025em"
          fill={`url(#${gradId})`}
        >
          {text}
        </text>
      </svg>
    </div>
  );
};
