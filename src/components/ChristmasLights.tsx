import React, { memo, useEffect, useState } from 'react';

interface ChristmasLightsProps {
  /** Horizontal inset classes to align cleanly with rounded pill headers or full-width bars */
  insetClassName?: string;
  /** Number of bulbs on wide desktop screens (mobile automatically renders a lighter subset) */
  variant?: 'pill' | 'full';
}

const BULB_PALETTE = [
  { name: 'red', color: '#ef4444', highlight: '#fecaca', glow: 'rgba(239, 68, 68, 0.72)' },
  { name: 'gold', color: '#f59e0b', highlight: '#fef3c7', glow: 'rgba(245, 158, 11, 0.72)' },
  { name: 'green', color: '#16a34a', highlight: '#bbf7d0', glow: 'rgba(22, 163, 74, 0.68)' },
  { name: 'blue', color: '#0ea5e9', highlight: '#bae6fd', glow: 'rgba(14, 165, 233, 0.72)' },
  { name: 'amber', color: '#f97316', highlight: '#fed7aa', glow: 'rgba(249, 115, 22, 0.7)' },
] as const;

const TWINKLE_CLASSES = [
  'xmas-bulb-twinkle-a',
  'xmas-bulb-twinkle-b',
  'xmas-bulb-twinkle-c',
] as const;

/** Natural scalloped cord drape offsets repeated across the strand */
const DROP_OFFSETS = ['0px', '3px', '5px', '3px', '0px', '2px', '4px', '2px'] as const;

function getBulbCountForWidth(variant: 'pill' | 'full' | string): number {
  const desktopCount = variant === 'full' ? 28 : 24;
  if (typeof window === 'undefined') return 10;
  if (window.innerWidth < 640) return 10;
  if (window.innerWidth < 1024) return 18;
  return desktopCount;
}

export const ChristmasLights: React.FC<ChristmasLightsProps> = memo(({
  insetClassName,
  variant = 'pill',
}) => {
  const [bulbCount, setBulbCount] = useState<number>(() => getBulbCountForWidth(variant));

  useEffect(() => {
    const syncCount = () => setBulbCount(getBulbCountForWidth(variant));
    syncCount();
    window.addEventListener('resize', syncCount, { passive: true });
    return () => window.removeEventListener('resize', syncCount);
  }, [variant]);

  const resolvedInset =
    insetClassName ?? (variant === 'full' ? 'left-0 right-0 px-1.5 sm:px-3' : 'left-3 right-3 sm:left-5 sm:right-5');

  return (
    <div
      aria-hidden="true"
      className={`xmas-lights-wrap pointer-events-none select-none absolute top-full -mt-[2px] ${resolvedInset} h-[30px] overflow-hidden z-20`}
    >
      {/* Subtle drooping pine-green wire along the bottom edge of the header */}
      <svg
        className="xmas-lights-wire absolute top-0 left-0 w-full h-[9px]"
        viewBox="0 0 1200 18"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M0 2 Q75 16 150 2 T300 2 T450 2 T600 2 T750 2 T900 2 T1050 2 T1200 2"
          stroke="#1f4d36"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>

      {/* Glowing mini bulbs */}
      <div className="relative flex items-start justify-around w-full">
        {Array.from({ length: bulbCount }, (_, idx) => {
          const palette = BULB_PALETTE[idx % BULB_PALETTE.length];
          const twinkle = TWINKLE_CLASSES[idx % TWINKLE_CLASSES.length];
          const drop = DROP_OFFSETS[idx % DROP_OFFSETS.length];

          return (
            <span
              key={idx}
              className="flex flex-col items-center shrink-0"
              style={{
                paddingTop: drop,
              }}
            >
              {/* Tiny socket cap */}
              <span className="w-[5px] h-[4px] rounded-t-[2px] bg-[#1a3c2b] block" />
              {/* Teardrop glowing bulb */}
              <span
                className={`xmas-bulb ${twinkle} block relative w-[8px] h-[10px] sm:w-[9px] sm:h-[11px] rounded-t-[3px] rounded-b-full`}
                style={{
                  background: `radial-gradient(circle at 35% 35%, ${palette.highlight} 0%, ${palette.color} 55%)`,
                  boxShadow: `0 2px 8px 1px ${palette.glow}`,
                  animationDelay: `${((idx * 0.43) % 2.6).toFixed(2)}s`,
                }}
              />
            </span>
          );
        })}
      </div>
    </div>
  );
});

ChristmasLights.displayName = 'ChristmasLights';
