import React from 'react';
import { LETTER_COLORS } from '../engine/bingoEngine';
import type { CalledItem } from '../types/bingo';

interface BingoBallProps {
  item: CalledItem;
  size?: 'sm' | 'md' | 'lg';
  animate?: boolean;
}

export const BingoBall: React.FC<BingoBallProps> = ({ item, size = 'md', animate = false }) => {
  const color = item.letter ? LETTER_COLORS[item.letter] : { bg: '#E63946', light: '#FEE2E4', text: '#B81D2A' };

  if (!item.letter) {
    // Theme pack prompt pill
    return (
      <div
        className={`theme-ball theme-ball--${size} ${animate ? 'ball-pop' : ''}`}
        role="status"
        aria-label={item.label}
      >
        <span className="theme-ball__label">{item.label}</span>
      </div>
    );
  }

  return (
    <div
      className={`bingo-ball bingo-ball--${size} ${animate ? 'ball-pop' : ''}`}
      style={{ '--ball-color': color.bg } as React.CSSProperties}
      role="status"
      aria-label={`${item.letter} ${item.number}`}
    >
      <div className="bingo-ball__inner">
        <span className="bingo-ball__letter">{item.letter}</span>
        <span className="bingo-ball__num">{item.number}</span>
      </div>
    </div>
  );
};
