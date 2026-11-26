import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { COLORS, EASE_IN_OUT } from '../config';

export interface CursorWaypoint {
  frame: number;
  x: number;
  y: number;
  click?: boolean;
}

interface CursorProps {
  waypoints: CursorWaypoint[];
  opacity?: number;
}

/**
 * After Effects-style pointer traveling along quadratic Bezier arcs
 * (~15% perpendicular control-point offset, easy-ease timing, 8-frame click press + ripple).
 */
export const Cursor: React.FC<CursorProps> = ({ waypoints, opacity = 1 }) => {
  const frame = useCurrentFrame();
  if (waypoints.length === 0 || opacity <= 0) return null;

  let x = waypoints[0].x;
  let y = waypoints[0].y;

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    if (frame >= a.frame && frame <= b.frame) {
      const span = Math.max(1, b.frame - a.frame);
      const rawT = (frame - a.frame) / span;
      const t = EASE_IN_OUT(Math.min(1, Math.max(0, rawT)));

      // Quadratic Bezier arc with ~15% perpendicular offset
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const bend = i % 2 === 0 ? -0.15 : 0.15;
      const cx = midX - dy * bend;
      const cy = midY + dx * bend;

      const u = 1 - t;
      x = u * u * a.x + 2 * u * t * cx + t * t * b.x;
      y = u * u * a.y + 2 * u * t * cy + t * t * b.y;
      break;
    } else if (frame > b.frame) {
      x = b.x;
      y = b.y;
    }
  }

  // Click press: scale 1 -> 0.90 -> 1 over 8 frames + vermilion ripple
  let pressScale = 1;
  let rippleProgress = -1;
  for (const wp of waypoints) {
    if (wp.click && frame >= wp.frame && frame <= wp.frame + 18) {
      const df = frame - wp.frame;
      if (df <= 8) {
        pressScale = interpolate(df, [0, 4, 8], [1, 0.88, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
      }
      rippleProgress = df / 18;
    }
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        transform: `translate3d(${x}px, ${y}px, 80px)`,
        pointerEvents: 'none',
        zIndex: 99,
        opacity,
      }}
    >
      {rippleProgress >= 0 && rippleProgress <= 1 && (
        <div
          style={{
            position: 'absolute',
            left: -20,
            top: -20,
            width: 40,
            height: 40,
            borderRadius: '50%',
            border: `2.5px solid ${COLORS.vermilionBright}`,
            transform: `scale(${0.4 + rippleProgress * 1.4})`,
            opacity: 1 - rippleProgress,
          }}
        />
      )}
      <svg
        width="34"
        height="38"
        viewBox="0 0 28 32"
        fill="none"
        style={{
          transform: `scale(${pressScale})`,
          transformOrigin: '2px 2px',
          filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.45))',
        }}
      >
        <path
          d="M3 2L24.5 16.2L14.4 18.2L19.1 28.4L15.1 30.2L10.4 19.9L3 26.2V2Z"
          fill={COLORS.inkDark}
          stroke={COLORS.paper}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
