import React, { useEffect, useMemo, useState } from 'react';

const PALETTE = {
  M: '#B8F2DF', // Signature pastel mint-green body
  H: '#D7FBF0', // Soft mint highlight
  S: '#8ED7C0', // Subtle mint shadow for depth & paws
  E: '#111418', // Crisp black pixel eyes, nose, mouth
  W: '#FFFFFF', // Crisp 1px eye highlight
  B: '#F2A3AA', // Soft coral-pink cheek blush
  Y: '#F7D26A', // Pixel star / sparkle accent
  C: '#86B9F8', // Pixel raindrop / teacup accent
  K: '#E9EDF2', // Light pixel cup accent
};

const BASE_GRID = [
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '............HH.......HH.......',
  '...........MMMM.....MMMH......',
  '...........MMMMM...MMMMM......',
  '..........MMMMMMMMMMMMMM......',
  '.........MMMMMMMMMMMMMMMM.....',
  '........MMMMMMMMMMMMMMMMMM....',
  '.......MMMMMMMMMMMMMMMMMMM....',
  '.......MMMMMMMMMEWMMMEWMMM....',
  '.......MMMMMMMMMEEMEMEEMMM....',
  '......MMMMMMMMBBMMEMEMMBBM....',
  '...MM.MMMMMMMMMMMMMMMMMMM.....',
  '...MMMMMMMMMMMMMMMMMMMMMM.....',
  '....MMMMMMMMMMMMMMMMMMMM......',
  '.....MMMMMMMMMMMMMMMMMM.......',
  '.......MMM...MM....MMM........',
  '........SS...SS.....SS........',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
];

function buildGrid({ variant = 'classic', motionFrame = 'idle', blink = false }) {
  const rows = BASE_GRID.map((row) => row.split(''));

  // Walk cycle & tail motion
  if (motionFrame === 'walk1') {
    // Tail flicks up slightly, legs step wide
    rows[15][3] = 'M';
    rows[15][4] = 'M';
    rows[16][3] = '.';
    rows[16][4] = '.';
    rows[20] = '......MMM....MM.....MMM.......'.split('');
    rows[21] = '.......SS....SS......SS.......'.split('');
  } else if (motionFrame === 'walk2') {
    // Legs pass inward, subtle 1px bounce feel
    rows[16][3] = 'M';
    rows[16][4] = 'M';
    rows[17][2] = 'M';
    rows[17][3] = 'M';
    rows[20] = '........MMM..MM...MMM.........'.split('');
    rows[21] = '.........SS..SS....SS.........'.split('');
  } else if (motionFrame === 'tailUp') {
    rows[15][3] = 'M';
    rows[15][4] = 'M';
    rows[16][3] = 'M';
    rows[16][4] = '.';
  }

  // Blink override (unless sleepy already has closed eyes)
  if (blink && variant !== 'sleepy' && variant !== 'happy') {
    rows[13] = '.......MMMMMMMMMMMMMMMMMMM....'.split('');
    rows[14][16] = 'E';
    rows[14][17] = 'E';
    rows[14][21] = 'E';
    rows[14][22] = 'E';
  }

  // Gallery / Mood variants
  if (variant === 'sleepy') {
    rows[13] = '.......MMMMMMMMMMMMMMMMMMM....'.split('');
    rows[14][16] = 'E';
    rows[14][17] = 'E';
    rows[14][21] = 'E';
    rows[14][22] = 'E';
    rows[4][24] = 'Y';
    rows[4][25] = 'Y';
    rows[5][25] = 'Y';
    rows[6][24] = 'Y';
    rows[6][25] = 'Y';
  } else if (variant === 'happy') {
    rows[13][16] = 'M';
    rows[13][17] = 'M';
    rows[13][21] = 'M';
    rows[13][22] = 'M';
    rows[14][16] = 'E';
    rows[14][17] = 'E';
    rows[14][21] = 'E';
    rows[14][22] = 'E';
    rows[13][16] = 'E';
    rows[13][22] = 'E';
    // Sparkles
    rows[4][5] = 'Y';
    rows[5][4] = 'Y';
    rows[5][5] = 'Y';
    rows[5][6] = 'Y';
    rows[6][5] = 'Y';
  } else if (variant === 'stargaze') {
    rows[3][4] = 'Y';
    rows[4][3] = 'Y';
    rows[4][4] = 'Y';
    rows[4][5] = 'Y';
    rows[5][4] = 'Y';
    rows[3][25] = 'Y';
    rows[6][27] = 'W';
    rows[10][3] = 'Y';
  } else if (variant === 'teacup') {
    rows[18][25] = 'K';
    rows[18][26] = 'K';
    rows[18][27] = 'K';
    rows[19][25] = 'K';
    rows[19][26] = 'C';
    rows[19][27] = 'K';
    rows[19][28] = 'K';
    rows[20][25] = 'K';
    rows[20][26] = 'K';
    rows[20][27] = 'K';
    rows[20][28] = 'K';
    rows[21][25] = 'K';
    rows[21][26] = 'K';
    rows[21][27] = 'K';
    rows[15][26] = 'W';
    rows[16][27] = 'W';
  } else if (variant === 'rainy') {
    rows[3][4] = 'C';
    rows[4][4] = 'C';
    rows[2][16] = 'C';
    rows[3][16] = 'C';
    rows[3][26] = 'C';
    rows[4][26] = 'C';
    rows[10][2] = 'C';
    rows[11][2] = 'C';
    rows[13][28] = 'C';
    rows[14][28] = 'C';
  }

  return rows;
}

function mergeRects(grid) {
  const rects = [];
  const cell = 5; // 30 * 5 = 150px canvas

  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    let x = 0;
    while (x < row.length) {
      const code = row[x];
      if (code === '.' || !PALETTE[code]) {
        x++;
        continue;
      }
      let span = 1;
      while (x + span < row.length && row[x + span] === code) {
        span++;
      }
      rects.push({
        key: `${y}-${x}-${code}`,
        x: x * cell,
        y: y * cell,
        width: span * cell,
        height: cell,
        fill: PALETTE[code],
      });
      x += span;
    }
  }
  return rects;
}

/**
 * Crisp 150x150 mint-green pixel-art cat component.
 * Supports frame-by-frame motion poses, blinking, and horizontal flip.
 */
export default function PixelCat({
  variant = 'classic',
  size = 150,
  className = '',
  showGridBg = false,
  motionFrame = 'idle',
  autoIdle = false,
  flipX = false,
  tight = false,
  tightScene = false,
  title = 'Mint-green pixel-art cat',
}) {
  const [idleTick, setIdleTick] = useState(0);

  useEffect(() => {
    if (!autoIdle) return;
    const timer = setInterval(() => {
      setIdleTick((t) => (t + 1) % 16);
    }, 260);
    return () => clearInterval(timer);
  }, [autoIdle]);

  const effectiveFrame = autoIdle
    ? idleTick % 4 === 1
      ? 'tailUp'
      : 'idle'
    : motionFrame;

  const isBlinking = autoIdle && (idleTick === 12 || idleTick === 13);

  const rects = useMemo(() => {
    const grid = buildGrid({
      variant,
      motionFrame: effectiveFrame,
      blink: isBlinking,
    });
    return mergeRects(grid);
  }, [variant, effectiveFrame, isBlinking]);

  const viewBox = tight
    ? '5 22 135 95'
    : tightScene
      ? '0 8 150 112'
      : '0 0 150 150';

  const svgHeight = tight
    ? Math.round((size * 95) / 135)
    : tightScene
      ? Math.round((size * 112) / 150)
      : size;

  return (
    <svg
      width={size}
      height={svgHeight}
      viewBox={viewBox}
      shapeRendering="crispEdges"
      role="img"
      aria-label={title}
      className={`pixel-cat-svg ${className}`}
    >
      {showGridBg && (
        <g opacity="0.18">
          <rect width="150" height="150" fill="#0d1014" />
          {Array.from({ length: 15 }).map((_, i) => (
            <React.Fragment key={i}>
              <rect x={i * 10} y="0" width="1" height="150" fill="#2a313c" />
              <rect x="0" y={i * 10} width="150" height="1" fill="#2a313c" />
            </React.Fragment>
          ))}
        </g>
      )}
      <g
        transform={
          flipX
            ? `translate(${tight ? 145 : 150}, 0) scale(-1, 1)`
            : undefined
        }
      >
        {rects.map((r) => (
          <rect
            key={r.key}
            x={r.x}
            y={r.y}
            width={r.width}
            height={r.height}
            fill={r.fill}
          />
        ))}
      </g>
    </svg>
  );
}
