import React, { useRef, useState } from 'react';
import { Check, Eraser, Pencil, X } from 'lucide-react';
import { BINGO_LETTERS, DEFAULT_CUSTOM_PATTERN, LETTER_COLORS } from '../engine/bingoEngine';

interface CustomPatternModalProps {
  initialCells: number[];
  onSave: (cells: number[]) => void;
  onClose: () => void;
}

const SHAPE_PRESETS: { label: string; cells: number[] }[] = [
  { label: 'Plus +', cells: [2, 7, 10, 11, 12, 13, 14, 17, 22] },
  { label: 'Diamond', cells: [2, 6, 8, 10, 14, 16, 18, 22] },
  { label: 'Heart', cells: [1, 3, 5, 7, 9, 10, 14, 16, 18, 22] },
  { label: 'Letter T', cells: [0, 1, 2, 3, 4, 7, 12, 17, 22] },
  { label: 'Letter L', cells: [0, 5, 10, 15, 20, 21, 22, 23, 24] },
  { label: 'Stamp', cells: [0, 1, 5, 6] },
];

export const CustomPatternModal: React.FC<CustomPatternModalProps> = ({
  initialCells,
  onSave,
  onClose,
}) => {
  const [selected, setSelected] = useState<Set<number>>(
    () => new Set(initialCells.length > 0 ? initialCells : DEFAULT_CUSTOM_PATTERN)
  );
  const paintModeRef = useRef<'add' | 'remove' | null>(null);

  const applyCell = (idx: number, mode: 'add' | 'remove') => {
    setSelected((prev) => {
      const has = prev.has(idx);
      if (mode === 'add' && has) return prev;
      if (mode === 'remove' && !has) return prev;
      const next = new Set(prev);
      if (mode === 'add') next.add(idx);
      else next.delete(idx);
      return next;
    });
  };

  const handlePointerDown = (idx: number, e: React.PointerEvent) => {
    e.preventDefault();
    const mode = selected.has(idx) ? 'remove' : 'add';
    paintModeRef.current = mode;
    applyCell(idx, mode);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const mode = paintModeRef.current;
    if (!mode) return;
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const cellEl = el?.closest('[data-pattern-idx]') as HTMLElement | null;
    if (!cellEl) return;
    const idx = Number(cellEl.dataset.patternIdx);
    if (Number.isInteger(idx) && idx >= 0 && idx < 25) {
      applyCell(idx, mode);
    }
  };

  const handlePointerUp = () => {
    paintModeRef.current = null;
  };

  const count = selected.size;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Draw Custom Winning Pattern"
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div className="modal-title-row">
            <Pencil size={20} className="text-emerald" />
            <div>
              <h3>Draw Custom Pattern</h3>
              <p className="modal-subtitle">Tap or drag across squares to paint your winning shape</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="preset-chips-row">
          {SHAPE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="preset-chip"
              onClick={() => setSelected(new Set(preset.cells))}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            className="preset-chip preset-chip--clear"
            onClick={() => setSelected(new Set())}
          >
            <Eraser size={13} />
            <span>Clear</span>
          </button>
        </div>

        <div className="pattern-draw-board" onPointerMove={handlePointerMove}>
          <div className="bingo-header-row bingo-header-row--compact">
            {BINGO_LETTERS.map((letter) => (
              <div
                key={letter}
                className="bingo-header-letter bingo-header-letter--compact"
                style={{ backgroundColor: LETTER_COLORS[letter].bg }}
              >
                {letter}
              </div>
            ))}
          </div>

          <div className="pattern-draw-grid" role="grid" aria-label="5 by 5 pattern drawing grid">
            {Array.from({ length: 25 }, (_, i) => {
              const isLit = selected.has(i);
              return (
                <button
                  key={i}
                  type="button"
                  data-pattern-idx={i}
                  aria-pressed={isLit}
                  aria-label={`Square ${i + 1}${i === 12 ? ' (center)' : ''}, ${isLit ? 'selected' : 'not selected'}`}
                  className={`pattern-draw-cell ${isLit ? 'is-lit' : ''} ${i === 12 ? 'is-center' : ''}`}
                  onPointerDown={(e) => handlePointerDown(i, e)}
                >
                  {i === 12 ? '★' : isLit ? '●' : ''}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pattern-draw-footer">
          <span className="pattern-count-note">
            {count === 0
              ? 'Select at least 1 square'
              : `${count} square${count === 1 ? '' : 's'} required to win`}
          </span>
          <div className="modal-actions-row">
            <button type="button" className="btn btn--secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--primary"
              disabled={count === 0}
              onClick={() => onSave(Array.from(selected).sort((a, b) => a - b))}
            >
              <Check size={18} />
              <span>Save Pattern</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
