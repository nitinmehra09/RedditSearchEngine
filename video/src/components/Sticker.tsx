import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS } from '../config';
import { FONTS } from '../fonts';

interface StickerProps {
  text: string;
  startFrame: number;
  rotate?: number;
  variant?: 'vermilion' | 'white' | 'dark';
  style?: React.CSSProperties;
}

/**
 * Playful tilted white-bordered pop-in sticker callout (matching GitSense reference style)
 * constrained to our 3-color Black / White / Signal Vermilion palette.
 */
export const Sticker: React.FC<StickerProps> = ({
  text,
  startFrame,
  rotate = -3,
  variant = 'vermilion',
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (frame < startFrame) return null;

  const p = spring({
    frame: frame - startFrame,
    fps,
    config: { damping: 11, mass: 0.7, stiffness: 210 },
  });

  const bg =
    variant === 'vermilion'
      ? COLORS.vermilionBright
      : variant === 'white'
        ? COLORS.paper
        : COLORS.inkDark;
  const fg =
    variant === 'white' ? COLORS.inkDark : COLORS.paper;

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '10px 20px',
        borderRadius: 999,
        backgroundColor: bg,
        color: fg,
        border: `4px solid ${COLORS.paper}`,
        boxShadow: '0 14px 32px rgba(0, 0, 0, 0.55)',
        fontFamily: FONTS.sans,
        fontSize: 18,
        fontWeight: 700,
        letterSpacing: '-0.015em',
        whiteSpace: 'nowrap',
        transform: `rotate(${rotate}deg) scale(${p})`,
        opacity: Math.min(1, p * 1.4),
        zIndex: 40,
        ...style,
      }}
    >
      {text}
    </div>
  );
};
