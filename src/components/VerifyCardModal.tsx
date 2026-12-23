import React, { useMemo, useState } from 'react';
import { CheckCircle2, Search, ShieldCheck, X, XCircle } from 'lucide-react';
import { BINGO_LETTERS, LETTER_COLORS, normalizeCode, verifyCardAgainstCalled } from '../engine/bingoEngine';
import type { BingoClaim, CalledItem, GameMode, WinPatternId } from '../types/bingo';

interface VerifyCardModalProps {
  mode: GameMode;
  themeId: string;
  maxNumber?: number;
  pattern: WinPatternId;
  customPatternCells?: number[];
  freeSpace: boolean;
  called: CalledItem[];
  initialClaim?: BingoClaim | null;
  onResolveClaim?: (claim: BingoClaim, valid: boolean, message: string) => void;
  onClose: () => void;
}

export const VerifyCardModal: React.FC<VerifyCardModalProps> = ({
  mode,
  themeId,
  maxNumber = 75,
  pattern,
  customPatternCells,
  freeSpace,
  called,
  initialClaim,
  onResolveClaim,
  onClose,
}) => {
  const [codeInput, setCodeInput] = useState(initialClaim?.cardCode ?? '');

  const cleanCode = normalizeCode(codeInput);
  const result = useMemo(() => {
    if (cleanCode.length < 3) return null;
    return verifyCardAgainstCalled(
      cleanCode,
      initialClaim?.mode ?? mode,
      initialClaim?.themeId ?? themeId,
      initialClaim?.pattern ?? pattern,
      initialClaim?.freeSpace ?? freeSpace,
      called,
      initialClaim?.customPatternCells ?? customPatternCells,
      initialClaim?.maxNumber ?? maxNumber
    );
  }, [cleanCode, initialClaim, mode, themeId, maxNumber, pattern, customPatternCells, freeSpace, called]);

  const winSet = new Set(result?.evaluation.winningCells ?? []);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Verify Bingo Card">
      <div className="modal-sheet modal-sheet--tall">
        <div className="modal-header">
          <div className="modal-title-row">
            <ShieldCheck size={22} className="text-emerald" />
            <div>
              <h3>Verify a Card</h3>
              <p className="modal-subtitle">
                {initialClaim
                  ? `Checking ${initialClaim.playerName}'s claim`
                  : 'Works 100% offline using any player’s 4-letter Card Code'}
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="verify-input-row">
          <Search size={18} className="verify-input-icon" />
          <input
            type="text"
            className="text-input text-input--code"
            placeholder="Enter Card Code (e.g. K7M4)"
            value={codeInput}
            onChange={(e) => setCodeInput(normalizeCode(e.target.value))}
            maxLength={6}
            autoCapitalize="characters"
            autoComplete="off"
          />
        </div>

        {result ? (
          <div className="verify-result-area">
            <div className={`verify-banner ${result.evaluation.isWin ? 'is-valid' : 'is-invalid'}`}>
              {result.evaluation.isWin ? (
                <>
                  <CheckCircle2 size={22} />
                  <div>
                    <strong>VALID BINGO!</strong>
                    <p>Card #{result.cardCode} matches the winning pattern with called balls.</p>
                  </div>
                </>
              ) : (
                <>
                  <XCircle size={22} />
                  <div>
                    <strong>Not a Bingo yet</strong>
                    <p>
                      {result.missingToWin.length > 0
                        ? `Still needs: ${result.missingToWin.join(', ')}`
                        : `Needs ${result.evaluation.cellsRemaining} more called square(s).`}
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="verify-mini-card">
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
              <div className="verify-grid">
                {result.cells.map((cell) => {
                  const isCalled = result.calledMask[cell.index];
                  const isWinCell = winSet.has(cell.index);
                  return (
                    <div
                      key={cell.index}
                      className={`verify-cell ${isCalled ? 'is-called' : ''} ${isWinCell ? 'is-win-cell' : ''}`}
                    >
                      {cell.isFree ? '★' : cell.value}
                    </div>
                  );
                })}
              </div>
            </div>

            {initialClaim && onResolveClaim && (
              <div className="modal-actions-row">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    onResolveClaim(
                      initialClaim,
                      false,
                      result.missingToWin.length
                        ? `Not quite yet! Missing ${result.missingToWin.join(', ')}`
                        : 'Keep playing — pattern not complete yet!'
                    );
                    onClose();
                  }}
                >
                  Send “Keep Playing”
                </button>
                <button
                  type="button"
                  className="btn btn--success"
                  disabled={!result.evaluation.isWin}
                  onClick={() => {
                    onResolveClaim(
                      initialClaim,
                      true,
                      `Confirmed BINGO for ${initialClaim.playerName} (Card #${initialClaim.cardCode})!`
                    );
                    onClose();
                  }}
                >
                  Confirm Winner!
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="verify-empty-hint">
            Ask the player for the 4-character code at the top-left of their card (like{' '}
            <code>#B4F9</code>) to check every square automatically.
          </div>
        )}
      </div>
    </div>
  );
};
