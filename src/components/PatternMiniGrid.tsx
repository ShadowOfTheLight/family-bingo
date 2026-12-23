import React from 'react';
import { DEFAULT_CUSTOM_PATTERN, WIN_PATTERNS } from '../engine/bingoEngine';
import type { WinPatternId } from '../types/bingo';

interface PatternMiniGridProps {
  pattern: WinPatternId;
  customCells?: number[];
  size?: 'sm' | 'md';
}

export const PatternMiniGrid: React.FC<PatternMiniGridProps> = ({
  pattern,
  customCells,
  size = 'sm',
}) => {
  const meta = WIN_PATTERNS.find((p) => p.id === pattern) ?? WIN_PATTERNS[0];
  const activeIndices =
    pattern === 'custom'
      ? customCells && customCells.length > 0
        ? customCells
        : DEFAULT_CUSTOM_PATTERN
      : meta.previewMask;
  const maskSet = new Set(activeIndices);

  return (
    <div
      className={`pattern-mini pattern-mini--${size}`}
      aria-label={`Winning pattern: ${meta.name}`}
      title={meta.description}
    >
      {Array.from({ length: 25 }, (_, i) => (
        <span
          key={i}
          className={`pattern-mini__dot ${maskSet.has(i) ? 'is-lit' : ''} ${i === 12 ? 'is-center' : ''}`}
        />
      ))}
    </div>
  );
};
