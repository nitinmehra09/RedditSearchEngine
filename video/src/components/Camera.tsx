import React from 'react';
import { AbsoluteFill } from 'remotion';

interface CameraProps {
  x?: number;
  y?: number;
  scale?: number;
  rotate?: number;
  perspective?: number;
  rotateX?: number;
  rotateY?: number;
  children: React.ReactNode;
}

/**
 * Center-anchored After Effects-style camera container.
 * Positioning from canvas center keeps safe zones clean across 16:9, 1:1, and 9:16.
 */
export const Camera: React.FC<CameraProps> = ({
  x = 0,
  y = 0,
  scale = 1,
  rotate = 0,
  perspective = 1600,
  rotateX = 0,
  rotateY = 0,
  children,
}) => {
  return (
    <AbsoluteFill
      style={{
        perspective,
        overflow: 'hidden',
      }}
    >
      <AbsoluteFill
        style={{
          transformOrigin: '50% 50%',
          transformStyle: 'preserve-3d',
          transform: `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotateZ(${rotate}deg) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
          willChange: 'transform',
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
