import React from 'react';
import { Sparkles, Star } from 'lucide-react';
import { BINGO_LETTERS, DAUBER_COLORS, LETTER_COLORS } from '../engine/bingoEngine';
import type { DauberColorId, PatternEvaluation, PlayerCard } from '../types/bingo';

interface BingoCardViewProps {
  card: PlayerCard;
  dauberId: DauberColorId;
  evaluation: PatternEvaluation;
  calledKeys?: Set<string>;
  assistEnabled?: boolean;
  onToggleCell: (index: number) => void;
}

export const BingoCardView: React.FC<BingoCardViewProps> = ({
  card,
  dauberId,
  evaluation,
  calledKeys,
  assistEnabled = false,
  onToggleCell,
}) => {
  const dauber = DAUBER_COLORS.find((d) => d.id === dauberId) ?? DAUBER_COLORS[0];
  const winningSet = new Set(evaluation.winningCells);
  const isThemeMode = card.mode === 'familyTheme';

  return (
    <div className={`bingo-card-shell ${evaluation.isWin ? 'is-winner' : ''}`}>
      <div className="bingo-card-topbar">
        <div className="card-code-chip" title="Share this code with the Host to verify BINGO">
          <span className="card-code-chip__label">CARD</span>
          <strong className="card-code-chip__code">#{card.code}</strong>
        </div>

        {evaluation.isWin ? (
          <div className="card-status-pill is-bingo">
            <Sparkles size={14} />
            <span>BINGO READY!</span>
          </div>
        ) : evaluation.cellsRemaining === 1 ? (
          <div className="card-status-pill is-close">
            <span>1 away!</span>
          </div>
        ) : (
          <div className="card-status-pill">
            <span>{evaluation.cellsRemaining} to go</span>
          </div>
        )}
      </div>

      <div className="bingo-header-row" aria-hidden="true">
        {BINGO_LETTERS.map((letter) => (
          <div
            key={letter}
            className="bingo-header-letter"
            style={{ backgroundColor: LETTER_COLORS[letter].bg }}
          >
            {letter}
          </div>
        ))}
      </div>

      <div
        className={`bingo-grid ${isThemeMode ? 'bingo-grid--theme' : ''}`}
        role="grid"
        aria-label={`Bingo card ${card.code}`}
      >
        {card.cells.map((cell) => {
          const isMarked = card.marked[cell.index];
          const isWinningCell = winningSet.has(cell.index);
          const isCalledHint =
            assistEnabled && !cell.isFree && !isMarked && Boolean(calledKeys?.has(cell.ballKey));

          return (
            <button
              key={cell.index}
              type="button"
              role="gridcell"
              aria-pressed={isMarked}
              aria-label={
                cell.isFree
                  ? 'Free space, marked'
                  : `${cell.ballKey}, ${isMarked ? 'marked' : 'unmarked'}`
              }
              className={[
                'bingo-cell',
                isThemeMode ? 'bingo-cell--theme' : '',
                cell.isFree ? 'is-free' : '',
                isMarked ? 'is-marked' : '',
                isWinningCell ? 'is-winning' : '',
                isCalledHint ? 'is-called-hint' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={
                isMarked
                  ? ({
                      '--dauber-bg': dauber.inkBg,
                      '--dauber-border': dauber.inkBorder,
                      '--dauber-text': dauber.inkText,
                    } as React.CSSProperties)
                  : undefined
              }
              onClick={() => onToggleCell(cell.index)}
            >
              {isMarked && <span className="dauber-stamp" aria-hidden="true" />}
              {isCalledHint && <span className="called-hint-dot" aria-hidden="true" />}

              <span className="bingo-cell__content">
                {cell.isFree ? (
                  <span className="free-cell-stack">
                    <Star size={18} fill="currentColor" strokeWidth={2} />
                    <span className="free-cell-word">FREE</span>
                  </span>
                ) : (
                  cell.value
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
