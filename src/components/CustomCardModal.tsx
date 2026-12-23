import React, { useMemo, useState } from 'react';
import { Check, Shuffle, Sparkles, Wand2, X } from 'lucide-react';
import {
  BINGO_LETTERS,
  DEFAULT_MAX_NUMBER,
  LETTER_COLORS,
  clampMaxNumber,
  createCustomPlayerCard,
  createPlayerCard,
  getColumnRanges,
  getThemePackById,
} from '../engine/bingoEngine';
import type { GameMode, PlayerCard } from '../types/bingo';

interface CustomCardModalProps {
  mode: GameMode;
  themeId: string;
  maxNumber?: number;
  freeSpace: boolean;
  initialCard?: PlayerCard | null;
  onSave: (card: PlayerCard) => void;
  onClose: () => void;
}

export const CustomCardModal: React.FC<CustomCardModalProps> = ({
  mode,
  themeId,
  maxNumber = DEFAULT_MAX_NUMBER,
  freeSpace,
  initialCard,
  onSave,
  onClose,
}) => {
  const safeMax = clampMaxNumber(maxNumber);
  const colRanges = useMemo(() => getColumnRanges(safeMax), [safeMax]);
  const [values, setValues] = useState<string[]>(() => {
    if (initialCard) {
      return initialCard.cells.map((c) => (c.isFree ? '' : c.value));
    }
    return Array.from({ length: 25 }, () => '');
  });

  const validation = useMemo(() => {
    const errors = new Map<number, string>();
    const seen = new Map<string, number[]>();

    for (let i = 0; i < 25; i++) {
      if (i === 12 && freeSpace) continue;
      const raw = values[i].trim();
      if (!raw) {
        errors.set(i, 'Empty');
        continue;
      }
      if (mode === 'classic75') {
        const col = i % 5;
        const range = colRanges[col];
        const num = Number(raw);
        if (!Number.isInteger(num) || num < range.min || num > range.max) {
          errors.set(i, `${range.letter}: ${range.min}-${range.max}`);
          continue;
        }
        const key = String(num);
        seen.set(key, [...(seen.get(key) ?? []), i]);
      } else {
        const key = raw.toLowerCase();
        seen.set(key, [...(seen.get(key) ?? []), i]);
      }
    }

    for (const indices of seen.values()) {
      if (indices.length > 1) {
        indices.forEach((idx) => errors.set(idx, 'Duplicate'));
      }
    }

    return { errors, isValid: errors.size === 0 };
  }, [values, mode, freeSpace, colRanges]);

  const handleAutoFillEmpty = () => {
    const sample = createPlayerCard(mode, themeId, freeSpace, undefined, safeMax);
    const next = [...values];

    if (mode === 'classic75') {
      for (let col = 0; col < 5; col++) {
        const range = colRanges[col];
        const used = new Set<number>();
        for (let r = 0; r < 5; r++) {
          const idx = r * 5 + col;
          if (idx === 12 && freeSpace) continue;
          const n = Number(next[idx].trim());
          if (Number.isInteger(n) && n >= range.min && n <= range.max) {
            used.add(n);
          }
        }
        const candidates = Array.from({ length: range.max - range.min + 1 }, (_, k) => range.min + k)
          .filter((n) => !used.has(n))
          .sort(() => Math.random() - 0.5);

        let ptr = 0;
        for (let r = 0; r < 5; r++) {
          const idx = r * 5 + col;
          if (idx === 12 && freeSpace) continue;
          const n = Number(next[idx].trim());
          const valid = Number.isInteger(n) && n >= range.min && n <= range.max && !validation.errors.has(idx);
          if (!next[idx].trim() || !valid) {
            next[idx] = String(candidates[ptr++] ?? sample.cells[idx].value);
          }
        }
      }
    } else {
      const pack = getThemePackById(themeId);
      const used = new Set(next.map((v) => v.trim().toLowerCase()).filter(Boolean));
      const pool = [...pack.items]
        .filter((item) => !used.has(item.toLowerCase()))
        .sort(() => Math.random() - 0.5);
      let ptr = 0;
      for (let i = 0; i < 25; i++) {
        if (i === 12 && freeSpace) continue;
        if (!next[i].trim()) {
          next[i] = pool[ptr++] ?? sample.cells[i].value;
        }
      }
    }

    setValues(next);
  };

  const handleRandomizeAll = () => {
    const sample = createPlayerCard(mode, themeId, freeSpace, undefined, safeMax);
    setValues(sample.cells.map((c) => (c.isFree ? '' : c.value)));
  };

  const handleSave = () => {
    if (!validation.isValid) return;
    const card = createCustomPlayerCard(mode, themeId, freeSpace, values, safeMax);
    onSave(card);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create Custom Bingo Card">
      <div className="modal-sheet modal-sheet--wide">
        <div className="modal-header">
          <div className="modal-title-row">
            <Sparkles size={20} className="text-emerald" />
            <div>
              <h3>Create Custom Card</h3>
              <p className="modal-subtitle">
                {mode === 'classic75'
                  ? 'Type your own lucky numbers per column, or auto-fill the rest'
                  : 'Customize any square on your 5×5 Family Theme card'}
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="preset-chips-row">
          <button type="button" className="preset-chip" onClick={handleAutoFillEmpty}>
            <Wand2 size={13} />
            <span>Auto-Fill Empty</span>
          </button>
          <button type="button" className="preset-chip" onClick={handleRandomizeAll}>
            <Shuffle size={13} />
            <span>Shuffle All</span>
          </button>
          <button
            type="button"
            className="preset-chip preset-chip--clear"
            onClick={() => setValues(Array.from({ length: 25 }, () => ''))}
          >
            <span>Clear</span>
          </button>
        </div>

        <div className="custom-card-editor">
          <div className="bingo-header-row bingo-header-row--compact">
            {BINGO_LETTERS.map((letter, colIdx) => (
              <div
                key={letter}
                className="bingo-header-letter bingo-header-letter--compact custom-col-head"
                style={{ backgroundColor: LETTER_COLORS[letter].bg }}
              >
                <span>{letter}</span>
                {mode === 'classic75' && (
                  <small>
                    {colRanges[colIdx].min}-{colRanges[colIdx].max}
                  </small>
                )}
              </div>
            ))}
          </div>

          <div className="custom-card-grid">
            {Array.from({ length: 25 }, (_, i) => {
              if (i === 12 && freeSpace) {
                return (
                  <div key={i} className="custom-card-cell custom-card-cell--free">
                    ★ FREE
                  </div>
                );
              }
              const col = i % 5;
              const range = colRanges[col];
              const err = validation.errors.get(i);
              const showErr = Boolean(err && values[i].trim() !== '');

              return (
                <input
                  key={i}
                  type={mode === 'classic75' ? 'number' : 'text'}
                  inputMode={mode === 'classic75' ? 'numeric' : 'text'}
                  min={mode === 'classic75' ? range.min : undefined}
                  max={mode === 'classic75' ? range.max : undefined}
                  placeholder={mode === 'classic75' ? `${range.min}-${range.max}` : `Square ${i + 1}`}
                  value={values[i]}
                  onChange={(e) => {
                    const next = [...values];
                    next[i] = e.target.value;
                    setValues(next);
                  }}
                  aria-label={`${BINGO_LETTERS[col]} row ${Math.floor(i / 5) + 1}`}
                  className={`custom-card-input ${mode === 'familyTheme' ? 'is-theme' : ''} ${showErr ? 'is-error' : ''}`}
                />
              );
            })}
          </div>
        </div>

        <div className="pattern-draw-footer">
          <span className="pattern-count-note">
            {validation.isValid
              ? 'All squares valid — ready to add to your hand!'
              : mode === 'classic75'
                ? 'Fill every square with unique numbers in each column range (or tap Auto-Fill).'
                : 'Fill every square with unique prompts (or tap Auto-Fill).'}
          </span>
          <div className="modal-actions-row">
            <button type="button" className="btn btn--secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--primary"
              disabled={!validation.isValid}
              onClick={handleSave}
            >
              <Check size={18} />
              <span>Save Custom Card</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
