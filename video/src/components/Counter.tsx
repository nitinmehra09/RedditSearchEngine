import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { EASE_OUT } from '../config';

interface CounterProps {
  from?: number;
  to: number;
  startFrame: number;
  durationFrames?: number;
  prefix?: string;
  suffix?: string;
  formatCommas?: boolean;
  style?: React.CSSProperties;
}

/**
 * Pure frame-driven count-up (~60 frames / 1s ease-out). Never jumps in 1 frame.
 */
export const Counter: React.FC<CounterProps> = ({
  from = 0,
  to,
  startFrame,
  durationFrames = 60,
  prefix = '',
  suffix = '',
  formatCommas = true,
  style,
}) => {
  const frame = useCurrentFrame();
  const raw = interpolate(frame, [startFrame, startFrame + durationFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT,
  });
  const current = Math.round(from + (to - from) * raw);
  const formatted = formatCommas ? current.toLocaleString('en-US') : String(current);

  return (
    <span style={{ fontVariantNumeric: 'tabular-nums', ...style }}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};
