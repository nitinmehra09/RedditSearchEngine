import React from 'react';
import { COLORS } from '../config';

interface HangingMascot3DProps {
  /** Drop progress 0..1 (spring driven by parent) */
  dropProgress: number;
  /** Pendulum angle in degrees */
  swingDeg: number;
  /** Top anchor Y where the wire begins */
  wireTop?: number;
  /** Wire length from wireTop to mascot */
  wireLength?: number;
  scale?: number;
}

/**
 * Glossy 3D clay/enamel Search-Bot mascot dangling from a hair-thin wire
 * (directly inspired by the user's Backdoor 3D reference image).
 * Casts an atmospheric crimson-vermilion spotlight halo behind it.
 */
export const HangingMascot3D: React.FC<HangingMascot3DProps> = ({
  dropProgress,
  swingDeg,
  wireTop = 0,
  wireLength = 355,
  scale = 1,
}) => {
  const currentLength = wireLength * dropProgress;

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: wireTop,
        transformOrigin: 'top center',
        transform: `translateX(-50%) rotate(${swingDeg}deg)`,
        pointerEvents: 'none',
        zIndex: 20,
      }}
    >
      {/* Volumetric crimson spotlight halo tied directly to the swinging 3D mascot */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: currentLength - 180,
          width: 780,
          height: 780,
          transform: 'translateX(-50%)',
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(220, 48, 24, 0.34) 0%, rgba(125, 22, 12, 0.16) 36%, rgba(10, 10, 11, 0) 70%)',
          filter: 'blur(8px)',
        }}
      />

      {/* Hair-thin glowing wire */}
      <div
        style={{
          width: 1.5,
          height: Math.max(0, currentLength),
          marginInline: 'auto',
          background: `linear-gradient(180deg, rgba(248,248,249,0.12) 0%, rgba(248,248,249,0.58) 65%, ${COLORS.vermilionTint} 100%)`,
        }}
      />

      {/* Glossy 3D Sculpted Vermilion Search-Bot Orb / Ghost-Bot */}
      <div
        style={{
          marginTop: -6,
          display: 'flex',
          justifyContent: 'center',
          transform: `scale(${scale})`,
          transformOrigin: 'top center',
          filter:
            'drop-shadow(0 18px 28px rgba(0, 0, 0, 0.72)) drop-shadow(0 0 26px rgba(255, 79, 36, 0.42))',
        }}
      >
        <svg width="118" height="126" viewBox="0 0 118 126" fill="none">
          <defs>
            {/* 3D Clay / Enamel body radial gradient */}
            <radialGradient id="mascotBody3D" cx="38%" cy="28%" r="68%">
              <stop offset="0%" stopColor="#ff7e5c" />
              <stop offset="32%" stopColor="#ef3b1c" />
              <stop offset="72%" stopColor="#a8180c" />
              <stop offset="100%" stopColor="#4f0805" />
            </radialGradient>

            {/* Rim bounce light from below */}
            <radialGradient id="mascotRim" cx="55%" cy="86%" r="55%">
              <stop offset="0%" stopColor="#ff6842" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#ff6842" stopOpacity="0" />
            </radialGradient>

            {/* Glossy specular studio softbox highlight */}
            <linearGradient id="mascotSpec" x1="25%" y1="15%" x2="60%" y2="55%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
              <stop offset="45%" stopColor="#ffd7cb" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>

            {/* Antenna glowing orb */}
            <radialGradient id="antennaOrb" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="45%" stopColor="#ff9b7d" />
              <stop offset="100%" stopColor="#d4351c" />
            </radialGradient>

            {/* 3D Side arms shading */}
            <radialGradient id="armShade" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#f54828" />
              <stop offset="75%" stopColor="#99140a" />
              <stop offset="100%" stopColor="#4c0704" />
            </radialGradient>
          </defs>

          {/* Subtle Reddit-inspired curved antenna stem */}
          <path
            d="M59 24 C 59 14, 71 10, 79 14"
            stroke="#ff9c82"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="81" cy="14" r="6.5" fill="url(#antennaOrb)" />

          {/* Tiny 3D side stub arms (like the playful clay mascot) */}
          <ellipse cx="22" cy="70" rx="11" ry="8" transform="rotate(-24 22 70)" fill="url(#armShade)" />
          <ellipse cx="96" cy="68" rx="11" ry="8" transform="rotate(24 96 68)" fill="url(#armShade)" />

          {/* Sculpted 3D rounded ghost-bot torso with scalloped base */}
          <path
            d="M59 22
               C 84 22, 97 38, 97 64
               C 97 80, 100 94, 93 103
               C 87 110, 80 105, 76 99
               C 72 94, 67 108, 59 108
               C 51 108, 46 94, 42 99
               C 38 105, 31 110, 25 103
               C 18 94, 21 80, 21 64
               C 21 38, 34 22, 59 22 Z"
            fill="url(#mascotBody3D)"
          />

          {/* Bottom crimson bounce light */}
          <path
            d="M59 22
               C 84 22, 97 38, 97 64
               C 97 80, 100 94, 93 103
               C 87 110, 80 105, 76 99
               C 72 94, 67 108, 59 108
               C 51 108, 46 94, 42 99
               C 38 105, 31 110, 25 103
               C 18 94, 21 80, 21 64
               C 21 38, 34 22, 59 22 Z"
            fill="url(#mascotRim)"
          />

          {/* Glossy clay specular crescent top-left */}
          <ellipse
            cx="45"
            cy="41"
            rx="16"
            ry="10"
            transform="rotate(-24 45 41)"
            fill="url(#mascotSpec)"
          />

          {/* Expressive glossy white pill eyes + subtle dark socket shadow */}
          <rect x="44.5" y="54" width="9.5" height="17" rx="4.75" fill="#4f0704" opacity="0.45" transform="translate(1.5, 2)" />
          <rect x="64" y="54" width="9.5" height="17" rx="4.75" fill="#4f0704" opacity="0.45" transform="translate(1.5, 2)" />

          <rect x="44.5" y="54" width="9.5" height="17" rx="4.75" fill="#fffaf8" />
          <rect x="64" y="54" width="9.5" height="17" rx="4.75" fill="#fffaf8" />

          {/* Friendly crisp arc smile */}
          <path
            d="M54 76.5 Q 59 81.5, 64 76.5"
            stroke="#fffaf8"
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </div>
    </div>
  );
};
