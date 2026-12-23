import React, { useState } from 'react';
import {
  Download,
  Heart,
  Megaphone,
  Minus,
  Moon,
  Pencil,
  Play,
  Plus,
  PlusSquare,
  Share,
  Sparkles,
  Sun,
  Ticket,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  BINGO_LETTERS,
  DEFAULT_CUSTOM_PATTERN,
  DEFAULT_MAX_NUMBER,
  LETTER_COLORS,
  MAX_MAX_NUMBER,
  MIN_MAX_NUMBER,
  WIN_PATTERNS,
  clampMaxNumber,
  getAllThemePacks,
  getColumnRanges,
  normalizeCode,
  saveCustomThemes,
} from '../engine/bingoEngine';
import type { GameMode, PlayerCard, ThemePack, WinPatternId } from '../types/bingo';
import { CustomCardModal } from './CustomCardModal';
import { CustomPatternModal } from './CustomPatternModal';
import { CustomThemeModal } from './CustomThemeModal';
import { PatternMiniGrid } from './PatternMiniGrid';

export interface LaunchConfig {
  role: 'player' | 'host' | 'solo';
  roomCode?: string;
  playerName: string;
  mode: GameMode;
  themeId: string;
  maxNumber: number;
  pattern: WinPatternId;
  customPatternCells: number[];
  cardCount: number;
  customCards: PlayerCard[];
  freeSpace: boolean;
}

interface LobbyViewProps {
  darkMode: boolean;
  onToggleDark: () => void;
  defaultPlayerName: string;
  playerResumeLabel: string | null;
  hostResumeLabel: string | null;
  onResumePlayer: () => void;
  onResumeHost: () => void;
  onClearPlayerSession: () => void;
  onClearHostSession: () => void;
  onLaunch: (config: LaunchConfig) => void;
  canPromptInstall: boolean;
  showIosHint: boolean;
  onInstallPwa: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  darkMode,
  onToggleDark,
  defaultPlayerName,
  playerResumeLabel,
  hostResumeLabel,
  onResumePlayer,
  onResumeHost,
  onClearPlayerSession,
  onClearHostSession,
  onLaunch,
  canPromptInstall,
  showIosHint,
  onInstallPwa,
}) => {
  const [activeTab, setActiveTab] = useState<'play' | 'host'>('play');
  const [playerName, setPlayerName] = useState(defaultPlayerName);
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState<GameMode>('classic75');
  const [maxNumber, setMaxNumber] = useState<number>(DEFAULT_MAX_NUMBER);
  const [showCustomBallRange, setShowCustomBallRange] = useState<boolean>(false);
  const [allThemes, setAllThemes] = useState<ThemePack[]>(() => getAllThemePacks());
  const [themeId, setThemeId] = useState<string>(() => getAllThemePacks()[0].id);
  const [pattern, setPattern] = useState<WinPatternId>('line');
  const [customPatternCells, setCustomPatternCells] = useState<number[]>(DEFAULT_CUSTOM_PATTERN);
  const [cardCount, setCardCount] = useState<number>(1);
  const [showCustomCount, setShowCustomCount] = useState<boolean>(false);
  const [customCards, setCustomCards] = useState<PlayerCard[]>([]);
  const [freeSpace, setFreeSpace] = useState<boolean>(true);
  const [showIosGuide, setShowIosGuide] = useState(false);

  // Modals
  const [showPatternModal, setShowPatternModal] = useState(false);
  const [showCustomCardModal, setShowCustomCardModal] = useState(false);
  const [showCustomThemeModal, setShowCustomThemeModal] = useState(false);

  const selectedTheme = allThemes.find((p) => p.id === themeId) ?? allThemes[0];
  const columnRanges = getColumnRanges(maxNumber);

  const handleMaxNumberChange = (nextVal: number) => {
    const clamped = clampMaxNumber(nextVal);
    if (clamped !== maxNumber) {
      setMaxNumber(clamped);
      setCustomCards([]); // Re-validate custom cards for new range
    }
  };

  const handleModeChange = (nextMode: GameMode) => {
    if (nextMode !== mode) {
      setMode(nextMode);
      setCustomCards([]); // Custom cards are mode-specific
    }
  };

  const handleThemeChange = (nextThemeId: string) => {
    if (nextThemeId !== themeId) {
      setThemeId(nextThemeId);
      setCustomCards([]);
    }
  };

  const handleSaveCustomTheme = (pack: ThemePack) => {
    const existingCustom = allThemes.filter((t) => t.isCustom);
    const updatedCustom = [...existingCustom, pack];
    saveCustomThemes(updatedCustom);
    setAllThemes(getAllThemePacks(updatedCustom));
    setThemeId(pack.id);
    setCustomCards([]);
    setShowCustomThemeModal(false);
  };

  const handleSaveCustomCard = (card: PlayerCard) => {
    setCustomCards((prev) => {
      const next = [...prev, card];
      if (next.length > cardCount) {
        setCardCount(next.length);
        if (next.length > 4) setShowCustomCount(true);
      }
      return next;
    });
    setShowCustomCardModal(false);
  };

  const handleStartPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    onLaunch({
      role: 'player',
      roomCode: normalizeCode(roomCode) || undefined,
      playerName: playerName.trim() || 'Player',
      mode,
      themeId,
      maxNumber,
      pattern,
      customPatternCells,
      cardCount: Math.max(cardCount, customCards.length),
      customCards,
      freeSpace,
    });
  };

  const handleStartHost = () => {
    onLaunch({
      role: 'host',
      playerName: playerName.trim() || 'Host',
      mode,
      themeId,
      maxNumber,
      pattern,
      customPatternCells,
      cardCount: 1,
      customCards: [],
      freeSpace,
    });
  };

  const handleStartSolo = () => {
    onLaunch({
      role: 'solo',
      playerName: playerName.trim() || 'Player',
      mode,
      themeId,
      maxNumber,
      pattern,
      customPatternCells,
      cardCount: Math.max(cardCount, customCards.length),
      customCards,
      freeSpace,
    });
  };

  return (
    <div className="lobby-page">
      <header className="lobby-topbar">
        <div className="brand-pill">
          <Sparkles size={15} />
          <span>PWA • Offline Ready</span>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleDark}
          aria-label={darkMode ? 'Switch to white light theme' : 'Switch to midnight teal dark theme'}
        >
          {darkMode ? <Sun size={19} /> : <Moon size={19} />}
        </button>
      </header>

      <section className="hero-banner">
        <div className="hero-balls" aria-hidden="true">
          {BINGO_LETTERS.map((letter, idx) => (
            <span
              key={letter}
              className="hero-ball"
              style={{
                backgroundColor: LETTER_COLORS[letter].bg,
                animationDelay: `${idx * 0.08}s`,
              }}
            >
              {letter}
            </span>
          ))}
        </div>
        <h1 className="hero-title">Family Bingo Night</h1>
        <p className="hero-subtitle">
          Play classic 75-ball or family theme Bingo together on every phone — no sign-up needed.
        </p>
      </section>

      {(playerResumeLabel || hostResumeLabel) && (
        <section className="resume-bar">
          {playerResumeLabel && (
            <div className="resume-pill-wrap">
              <button type="button" className="resume-pill" onClick={onResumePlayer}>
                <Play size={15} fill="currentColor" />
                <span className="resume-pill__text">
                  <strong>Resume Card</strong>
                  <small>{playerResumeLabel}</small>
                </span>
              </button>
              <button
                type="button"
                className="resume-dismiss-btn"
                onClick={onClearPlayerSession}
                aria-label="Discard saved player session"
                title="Clear saved player session"
              >
                <X size={14} />
              </button>
            </div>
          )}
          {hostResumeLabel && (
            <div className="resume-pill-wrap">
              <button
                type="button"
                className="resume-pill resume-pill--host"
                onClick={onResumeHost}
              >
                <Megaphone size={15} />
                <span className="resume-pill__text">
                  <strong>Resume Host</strong>
                  <small>{hostResumeLabel}</small>
                </span>
              </button>
              <button
                type="button"
                className="resume-dismiss-btn"
                onClick={onClearHostSession}
                aria-label="Discard saved host session"
                title="Clear saved host session"
              >
                <X size={14} />
              </button>
            </div>
          )}
        </section>
      )}

      {(canPromptInstall || showIosHint) && (
        <section className="install-banner">
          <div className="install-banner__copy">
            <strong>Install on your phone</strong>
            <span>Full-screen app with offline cards & zero browser bars</span>
          </div>
          <button
            type="button"
            className="btn btn--sm btn--primary"
            onClick={() => {
              if (canPromptInstall) {
                onInstallPwa();
              } else {
                setShowIosGuide(true);
              }
            }}
          >
            <Download size={16} />
            <span>Install</span>
          </button>
        </section>
      )}

      <div className="segmented-tabs" role="tablist" aria-label="Choose your role">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'play'}
          className={`segmented-tab ${activeTab === 'play' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('play')}
        >
          <Ticket size={18} />
          <span>Play a Card</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'host'}
          className={`segmented-tab ${activeTab === 'host' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('host')}
        >
          <Megaphone size={18} />
          <span>Host / Caller</span>
        </button>
      </div>

      <section className="setup-card">
        <div className={activeTab === 'play' ? 'lobby-identity-row' : ''}>
          <div className="field-group">
            <label className="field-label" htmlFor="player-name-input">
              Your Name
            </label>
            <input
              id="player-name-input"
              type="text"
              className="text-input"
              placeholder="e.g. Maya, Grandpa Joe..."
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              maxLength={20}
            />
          </div>

          {activeTab === 'play' && (
            <div className="field-group">
              <label className="field-label" htmlFor="room-code-input">
                Room Code <span className="field-optional">(optional — blank for offline)</span>
              </label>
              <input
                id="room-code-input"
                type="text"
                className="text-input text-input--code"
                placeholder="e.g. K7M4"
                value={roomCode}
                onChange={(e) => setRoomCode(normalizeCode(e.target.value))}
                maxLength={6}
                autoCapitalize="characters"
                autoComplete="off"
              />
            </div>
          )}
        </div>

        <div className="field-group">
          <span className="field-label">Game Style</span>
          <div className="choice-grid choice-grid--2">
            <button
              type="button"
              className={`choice-tile ${mode === 'classic75' ? 'is-selected' : ''}`}
              onClick={() => handleModeChange('classic75')}
            >
              <span className="choice-tile__emoji">🎱</span>
              <strong>Classic {maxNumber}-Ball</strong>
              <small>B-I-N-G-O numbers 1–{maxNumber}</small>
            </button>
            <button
              type="button"
              className={`choice-tile ${mode === 'familyTheme' ? 'is-selected' : ''}`}
              onClick={() => handleModeChange('familyTheme')}
            >
              <span className="choice-tile__emoji">🎲</span>
              <strong>Family Themes</strong>
              <small>Game night, movies & custom</small>
            </button>
          </div>
        </div>

        {mode === 'classic75' && (
          <div className="field-group">
            <div className="field-label-row">
              <span className="field-label">Number of Balls (Up to 100)</span>
              <span className="field-hint-badge">1–{maxNumber}</span>
            </div>
            <div className="count-pills count-pills--4">
              {[75, 90, 100].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`count-pill ${!showCustomBallRange && maxNumber === preset ? 'is-selected' : ''}`}
                  onClick={() => {
                    setShowCustomBallRange(false);
                    handleMaxNumberChange(preset);
                  }}
                >
                  {preset}
                </button>
              ))}
              <button
                type="button"
                className={`count-pill count-pill--custom ${showCustomBallRange || ![75, 90, 100].includes(maxNumber) ? 'is-selected' : ''}`}
                onClick={() => setShowCustomBallRange((v) => !v)}
              >
                Custom
              </button>
            </div>

            {showCustomBallRange && (
              <div className="ball-range-custom-box">
                <div className="custom-count-stepper">
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => handleMaxNumberChange(maxNumber - 5)}
                    aria-label="Decrease max number by 5"
                  >
                    <Minus size={14} />
                  </button>
                  <div className="ball-range-input-wrap">
                    <input
                      type="number"
                      min={MIN_MAX_NUMBER}
                      max={MAX_MAX_NUMBER}
                      value={maxNumber}
                      aria-label="Custom maximum Bingo number"
                      className="ball-range-number-input"
                      onChange={(e) => {
                        const parsed = parseInt(e.target.value, 10);
                        if (Number.isFinite(parsed)) {
                          handleMaxNumberChange(parsed);
                        }
                      }}
                    />
                    <span>balls</span>
                  </div>
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => handleMaxNumberChange(maxNumber + 5)}
                    aria-label="Increase max number by 5"
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <input
                  type="range"
                  min={MIN_MAX_NUMBER}
                  max={MAX_MAX_NUMBER}
                  value={maxNumber}
                  aria-label="Slide to choose number of Bingo balls"
                  className="ball-range-slider"
                  onChange={(e) => handleMaxNumberChange(Number(e.target.value))}
                />
              </div>
            )}

            <div className="column-range-preview">
              {columnRanges.map((r) => (
                <span key={r.letter} className="col-range-pill">
                  <strong style={{ color: LETTER_COLORS[r.letter].bg }}>{r.letter}</strong> {r.min}–{r.max}
                </span>
              ))}
            </div>
          </div>
        )}

        {mode === 'familyTheme' && (
          <div className="field-group">
            <div className="field-label-row">
              <span className="field-label">Choose a Theme Pack</span>
              <button
                type="button"
                className="preset-chip"
                onClick={() => setShowCustomThemeModal(true)}
              >
                <Plus size={13} />
                <span>Custom Theme</span>
              </button>
            </div>
            <div className="theme-pack-grid">
              {allThemes.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  className={`theme-pack-btn ${themeId === pack.id ? 'is-selected' : ''}`}
                  onClick={() => handleThemeChange(pack.id)}
                >
                  <span className="theme-pack-btn__emoji">{pack.emoji}</span>
                  <div>
                    <strong>{pack.name}</strong>
                    <small>{pack.tagline}</small>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="field-group">
          <div className="field-label-row">
            <span className="field-label">Winning Pattern</span>
            {pattern === 'custom' && (
              <button
                type="button"
                className="preset-chip"
                onClick={() => setShowPatternModal(true)}
              >
                <Pencil size={12} />
                <span>Edit Shape ({customPatternCells.length})</span>
              </button>
            )}
          </div>
          <div className="pattern-picker-grid">
            {WIN_PATTERNS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`pattern-chip ${pattern === p.id ? 'is-selected' : ''} ${p.id === 'custom' ? 'pattern-chip--custom' : ''}`}
                onClick={() => {
                  setPattern(p.id);
                  if (p.id === 'custom') {
                    setShowPatternModal(true);
                  }
                }}
              >
                <PatternMiniGrid
                  pattern={p.id}
                  customCells={p.id === 'custom' ? customPatternCells : undefined}
                  size="sm"
                />
                <span>{p.id === 'custom' ? 'Draw Custom' : p.shortName}</span>
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'play' && (
          <>
            <div className="field-row-split">
              <div className="field-group">
                <span className="field-label">Cards to Play</span>
                <div className="count-pills count-pills--5">
                  {[1, 2, 3, 4].map((count) => (
                    <button
                      key={count}
                      type="button"
                      className={`count-pill ${!showCustomCount && cardCount === count ? 'is-selected' : ''}`}
                      onClick={() => {
                        setShowCustomCount(false);
                        setCardCount(count);
                      }}
                    >
                      {count}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`count-pill count-pill--custom ${showCustomCount || cardCount > 4 ? 'is-selected' : ''}`}
                    onClick={() => {
                      setShowCustomCount(true);
                      if (cardCount <= 4) setCardCount(5);
                    }}
                    title="Pick a custom number of cards (up to 12)"
                  >
                    {cardCount > 4 ? cardCount : '5+'}
                  </button>
                </div>

                {showCustomCount && (
                  <div className="custom-count-stepper">
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => setCardCount((c) => Math.max(1, c - 1))}
                      aria-label="Decrease card count"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="stepper-value">{cardCount} cards</span>
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => setCardCount((c) => Math.min(12, c + 1))}
                      aria-label="Increase card count"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                )}
              </div>

              <div className="field-group">
                <span className="field-label">Center Square</span>
                <button
                  type="button"
                  className={`toggle-pill ${freeSpace ? 'is-on' : ''}`}
                  onClick={() => setFreeSpace((v) => !v)}
                >
                  <span>{freeSpace ? '★ FREE Space' : 'No Free Space'}</span>
                </button>
              </div>
            </div>

            <div className="custom-cards-box">
              <div className="custom-cards-box__head">
                <div>
                  <strong>Custom Bingo Cards</strong>
                  <small>Design your own lucky numbers or prompts</small>
                </div>
                <button
                  type="button"
                  className="btn btn--sm btn--secondary"
                  onClick={() => setShowCustomCardModal(true)}
                >
                  <Plus size={15} />
                  <span>Create Card</span>
                </button>
              </div>

              {customCards.length > 0 && (
                <div className="custom-cards-list">
                  {customCards.map((card, i) => (
                    <span key={card.id} className="custom-card-pill">
                      <span>
                        Custom #{i + 1} ({card.code})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomCards((prev) => prev.filter((c) => c.id !== card.id))
                        }
                        aria-label={`Remove custom card ${i + 1}`}
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'host' && (
          <div className="field-group">
            <label className="inline-check">
              <input
                type="checkbox"
                checked={freeSpace}
                onChange={(e) => setFreeSpace(e.target.checked)}
              />
              <span>Include center FREE star on player cards</span>
            </label>
          </div>
        )}

        {activeTab === 'play' ? (
          <form onSubmit={handleStartPlayer} className="launch-actions">
            <button type="submit" className="btn btn--primary btn--lg btn--full">
              <Users size={20} />
              <span>
                {roomCode
                  ? `Join Room ${roomCode}`
                  : `Get My ${Math.max(cardCount, customCards.length) === 1 ? 'Bingo Card' : `${Math.max(cardCount, customCards.length)} Bingo Cards`}`}
              </span>
            </button>

            <button
              type="button"
              className="btn btn--accent btn--full"
              onClick={handleStartSolo}
            >
              <Zap size={18} />
              <span>Solo Quick Play (Built-in Caller)</span>
            </button>
          </form>
        ) : (
          <div className="launch-actions">
            <button
              type="button"
              className="btn btn--primary btn--lg btn--full"
              onClick={handleStartHost}
            >
              <Megaphone size={20} />
              <span>
                Start New Host Room •{' '}
                {mode === 'classic75' ? `${maxNumber}-Ball` : selectedTheme?.name ?? 'Theme'}
              </span>
            </button>
          </div>
        )}
      </section>

      <footer className="lobby-footer">
        <span>Works offline on iOS & Android • Every card has a 4-letter verification code</span>
        <span className="made-with-love">
          Made with <Heart size={14} fill="#E63946" color="#E63946" aria-hidden="true" /> by{' '}
          <strong>Vimal</strong>
        </span>
      </footer>

      {showPatternModal && (
        <CustomPatternModal
          initialCells={customPatternCells}
          onSave={(cells) => {
            setCustomPatternCells(cells);
            setPattern('custom');
            setShowPatternModal(false);
          }}
          onClose={() => setShowPatternModal(false)}
        />
      )}

      {showCustomCardModal && (
        <CustomCardModal
          mode={mode}
          themeId={themeId}
          maxNumber={maxNumber}
          freeSpace={freeSpace}
          onSave={handleSaveCustomCard}
          onClose={() => setShowCustomCardModal(false)}
        />
      )}

      {showCustomThemeModal && (
        <CustomThemeModal
          onSave={handleSaveCustomTheme}
          onClose={() => setShowCustomThemeModal(false)}
        />
      )}

      {showIosGuide && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Install Family Bingo Night on iPhone or iPad"
        >
          <div className="modal-sheet">
            <div className="modal-header">
              <div className="modal-title-row">
                <Download size={20} className="text-emerald" />
                <div>
                  <h3>Install on iPhone / iPad</h3>
                  <p className="modal-subtitle">
                    Apple Safari installs web apps via the Share menu
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowIosGuide(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <ol className="ios-steps-list">
              <li>
                <span className="ios-step-icon">
                  <Share size={18} />
                </span>
                <div>
                  <strong>1. Tap the Share button</strong>
                  <small>The square-with-arrow icon in Safari’s bottom bar</small>
                </div>
              </li>
              <li>
                <span className="ios-step-icon">
                  <PlusSquare size={18} />
                </span>
                <div>
                  <strong>2. Tap “Add to Home Screen”</strong>
                  <small>Scroll down in the Share sheet if you don’t see it right away</small>
                </div>
              </li>
              <li>
                <span className="ios-step-icon">
                  <Sparkles size={18} />
                </span>
                <div>
                  <strong>3. Tap “Add” in the top-right</strong>
                  <small>Family Bingo Night will open full-screen and work offline</small>
                </div>
              </li>
            </ol>

            <button
              type="button"
              className="btn btn--primary btn--full"
              onClick={() => setShowIosGuide(false)}
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
