import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Heart,
  History,
  Moon,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  DAUBER_COLORS,
  DEFAULT_CUSTOM_PATTERN,
  DEFAULT_MAX_NUMBER,
  WIN_PATTERNS,
  clampMaxNumber,
  createPlayerCard,
  evaluatePattern,
  getFullPool,
} from '../engine/bingoEngine';
import { RoomSyncClient, type SyncTransportStatus } from '../engine/roomSync';
import {
  announceCalledItem,
  playBallDrawSound,
  playBingoFanfare,
  playDaubSound,
  playUndaubSound,
  triggerHaptic,
} from '../engine/sound';
import { useWakeLock } from '../engine/wakeLock';
import type {
  CalledItem,
  ClaimResult,
  DauberColorId,
  GameMode,
  HostGameState,
  PlayerCard,
  WinPatternId,
} from '../types/bingo';
import { BingoBall } from './BingoBall';
import { BingoCardView } from './BingoCardView';
import { CustomCardModal } from './CustomCardModal';
import { CustomPatternModal } from './CustomPatternModal';
import { PatternMiniGrid } from './PatternMiniGrid';

export interface PlayerSessionData {
  isSolo: boolean;
  roomCode?: string;
  playerName: string;
  mode: GameMode;
  themeId: string;
  maxNumber?: number;
  pattern: WinPatternId;
  customPatternCells?: number[];
  freeSpace: boolean;
  cards: PlayerCard[];
  dauberId: DauberColorId;
  soloCalled: CalledItem[];
}

interface PlayerViewProps {
  session: PlayerSessionData;
  onSessionChange: (next: PlayerSessionData) => void;
  onExit: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
}

const MAX_CARDS = 12;

export const PlayerView: React.FC<PlayerViewProps> = ({
  session,
  onSessionChange,
  onExit,
  darkMode,
  onToggleDark,
}) => {
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [assistEnabled, setAssistEnabled] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [showPatternPicker, setShowPatternPicker] = useState(false);
  const [showCustomPatternModal, setShowCustomPatternModal] = useState(false);
  const [customCardModalMode, setCustomCardModalMode] = useState<'create' | 'edit' | null>(null);
  const [claimedCardCode, setClaimedCardCode] = useState<string | null>(null);
  const [claimFeedback, setClaimFeedback] = useState<ClaimResult | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncTransportStatus>('offline');
  const [hostState, setHostState] = useState<HostGameState | null>(null);

  // Solo auto-caller state
  const [soloAutoPlay, setSoloAutoPlay] = useState(false);
  const [soloVoice, setSoloVoice] = useState(false);

  const syncRef = useRef<RoomSyncClient | null>(null);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  useWakeLock(true);

  const activeMaxNumber = clampMaxNumber(session.maxNumber ?? DEFAULT_MAX_NUMBER);

  const activeCustomPattern =
    session.customPatternCells && session.customPatternCells.length > 0
      ? session.customPatternCells
      : DEFAULT_CUSTOM_PATTERN;

  // Sync with Host room if a roomCode is set
  useEffect(() => {
    if (!session.roomCode || session.isSolo) return;

    const client = new RoomSyncClient({
      roomCode: session.roomCode,
      role: 'player',
      name: session.playerName,
      callbacks: {
        onStatusChange: setSyncStatus,
        onHostState: (incoming) => {
          setHostState(incoming);
          const cur = sessionRef.current;
          const incomingCustomKey = (incoming.customPatternCells ?? []).join(',');
          const curCustomKey = (cur.customPatternCells ?? []).join(',');
          const incomingMax = clampMaxNumber(incoming.maxNumber ?? DEFAULT_MAX_NUMBER);
          const curMax = clampMaxNumber(cur.maxNumber ?? DEFAULT_MAX_NUMBER);
          if (
            cur.pattern !== incoming.pattern ||
            curCustomKey !== incomingCustomKey ||
            cur.mode !== incoming.mode ||
            cur.themeId !== incoming.themeId ||
            curMax !== incomingMax ||
            cur.freeSpace !== incoming.freeSpace
          ) {
            const rebuildCards =
              cur.mode !== incoming.mode ||
              cur.themeId !== incoming.themeId ||
              curMax !== incomingMax ||
              cur.freeSpace !== incoming.freeSpace
                ? cur.cards.map((c) =>
                    c.isCustom
                      ? c
                      : createPlayerCard(
                          incoming.mode,
                          incoming.themeId,
                          incoming.freeSpace,
                          c.code,
                          incomingMax
                        )
                  )
                : cur.cards;
            onSessionChange({
              ...cur,
              mode: incoming.mode,
              themeId: incoming.themeId,
              maxNumber: incomingMax,
              pattern: incoming.pattern,
              customPatternCells: incoming.customPatternCells ?? cur.customPatternCells,
              freeSpace: incoming.freeSpace,
              cards: rebuildCards,
            });
          }
        },
        onClaimResult: (result) => {
          setClaimFeedback(result);
          if (result.valid) {
            playBingoFanfare(true);
            confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
          }
        },
      },
    });
    syncRef.current = client;
    return () => {
      client.close();
      syncRef.current = null;
    };
  }, [session.roomCode, session.isSolo, session.playerName, onSessionChange]);

  const calledItems: CalledItem[] = session.isSolo
    ? session.soloCalled
    : hostState?.called ?? [];

  const latestCall = calledItems.length > 0 ? calledItems[calledItems.length - 1] : null;
  const calledKeys = useMemo(() => new Set(calledItems.map((c) => c.key)), [calledItems]);

  // Solo draw logic
  const drawSoloBall = () => {
    const cur = sessionRef.current;
    const pool = getFullPool(
      cur.mode,
      cur.themeId,
      undefined,
      clampMaxNumber(cur.maxNumber ?? DEFAULT_MAX_NUMBER)
    );
    const already = new Set(cur.soloCalled.map((c) => c.key));
    const remaining = pool.filter((item) => !already.has(item.key));
    if (remaining.length === 0) {
      setSoloAutoPlay(false);
      return;
    }
    const picked = remaining[Math.floor(Math.random() * remaining.length)];
    const called: CalledItem = { ...picked, calledAt: Date.now() };
    playBallDrawSound(soundEnabled);
    announceCalledItem(called, { enabled: soloVoice, includeNickname: true });
    onSessionChange({
      ...cur,
      soloCalled: [...cur.soloCalled, called],
    });
  };

  useEffect(() => {
    if (!session.isSolo || !soloAutoPlay) return;
    const timer = window.setInterval(drawSoloBall, 4500);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.isSolo, soloAutoPlay, soundEnabled, soloVoice]);

  const safeIdx = Math.min(activeCardIdx, Math.max(0, session.cards.length - 1));
  const activeCard = session.cards[safeIdx];

  const cardEvaluations = useMemo(
    () =>
      session.cards.map((card) =>
        evaluatePattern(card.marked, session.pattern, activeCustomPattern)
      ),
    [session.cards, session.pattern, activeCustomPattern]
  );

  const activeEval = cardEvaluations[safeIdx];
  const anyCardWin = cardEvaluations.some((e) => e.isWin);
  const currentPatternMeta =
    WIN_PATTERNS.find((p) => p.id === session.pattern) ?? WIN_PATTERNS[0];

  const handleToggleCell = (cellIndex: number) => {
    const card = session.cards[safeIdx];
    if (!card) return;
    const cell = card.cells[cellIndex];
    if (cell.isFree) return;

    const nextMarked = [...card.marked];
    const willMark = !nextMarked[cellIndex];
    nextMarked[cellIndex] = willMark;

    if (willMark) {
      playDaubSound(soundEnabled);
      triggerHaptic(14);
    } else {
      playUndaubSound(soundEnabled);
      triggerHaptic(8);
    }

    const updatedCards = session.cards.map((c, idx) =>
      idx === safeIdx ? { ...c, marked: nextMarked } : c
    );
    onSessionChange({ ...session, cards: updatedCards });

    const nextEval = evaluatePattern(nextMarked, session.pattern, activeCustomPattern);
    if (willMark && nextEval.isWin && !activeEval.isWin) {
      triggerHaptic([30, 40, 60]);
    }
  };

  const handleClearMarks = () => {
    const updatedCards = session.cards.map((c, idx) =>
      idx === safeIdx ? { ...c, marked: c.cells.map((cell) => cell.isFree) } : c
    );
    onSessionChange({ ...session, cards: updatedCards });
  };

  const handleNewCard = () => {
    const replacement = createPlayerCard(
      session.mode,
      session.themeId,
      session.freeSpace,
      undefined,
      activeMaxNumber
    );
    const updatedCards = session.cards.map((c, idx) => (idx === safeIdx ? replacement : c));
    onSessionChange({ ...session, cards: updatedCards });
  };

  const handleAddCard = () => {
    if (session.cards.length >= MAX_CARDS) return;
    const extra = createPlayerCard(
      session.mode,
      session.themeId,
      session.freeSpace,
      undefined,
      activeMaxNumber
    );
    onSessionChange({ ...session, cards: [...session.cards, extra] });
    setActiveCardIdx(session.cards.length);
  };

  const handleSaveCustomCard = (customCard: PlayerCard) => {
    if (customCardModalMode === 'edit') {
      const updated = session.cards.map((c, idx) => (idx === safeIdx ? customCard : c));
      onSessionChange({ ...session, cards: updated });
    } else {
      if (session.cards.length < MAX_CARDS) {
        onSessionChange({ ...session, cards: [...session.cards, customCard] });
        setActiveCardIdx(session.cards.length);
      }
    }
    setCustomCardModalMode(null);
  };

  const handleShoutBingo = () => {
    if (!activeCard) return;
    setSoloAutoPlay(false);
    setClaimedCardCode(activeCard.code);
    setClaimFeedback(null);
    playBingoFanfare(soundEnabled);
    triggerHaptic([50, 40, 50, 40, 120]);
    confetti({
      particleCount: 110,
      spread: 75,
      origin: { y: 0.65 },
      colors: ['#E63946', '#FFB703', '#2A9D8F', '#2563EB', '#9333EA'],
    });

    if (syncRef.current && session.roomCode) {
      syncRef.current.sendBingoClaim({
        claimId: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        playerName: session.playerName,
        cardCode: activeCard.code,
        mode: session.mode,
        themeId: session.themeId,
        maxNumber: activeMaxNumber,
        pattern: session.pattern,
        customPatternCells: session.pattern === 'custom' ? activeCustomPattern : undefined,
        freeSpace: session.freeSpace,
        timestamp: Date.now(),
      });
    }
  };

  const handleResetSolo = () => {
    setSoloAutoPlay(false);
    const freshCards = session.cards.map((c) => ({
      ...c,
      marked: c.cells.map((cell) => cell.isFree),
    }));
    onSessionChange({
      ...session,
      cards: freshCards,
      soloCalled: [],
    });
    setClaimedCardCode(null);
  };

  return (
    <div className="game-screen">
      <header className="game-topbar">
        <button type="button" className="icon-btn" onClick={onExit} aria-label="Back to lobby">
          <ArrowLeft size={20} />
        </button>

        <div className="topbar-center-group">
          {session.isSolo ? (
            <span className="status-pill status-pill--solo">Solo Play</span>
          ) : session.roomCode ? (
            <span
              className={`status-pill ${syncStatus === 'live' ? 'status-pill--live' : 'status-pill--offline'}`}
            >
              {syncStatus === 'live' ? <Wifi size={13} /> : <WifiOff size={13} />}
              <span>Room {session.roomCode}</span>
            </span>
          ) : (
            <span className="status-pill">Offline Card</span>
          )}

          <button
            type="button"
            className="pattern-topbar-btn"
            onClick={() => setShowPatternPicker((v) => !v)}
            title="View or change winning pattern"
          >
            <PatternMiniGrid
              pattern={session.pattern}
              customCells={session.pattern === 'custom' ? activeCustomPattern : undefined}
              size="sm"
            />
            <span>{currentPatternMeta.shortName}</span>
            {showPatternPicker ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        <div className="topbar-right-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          >
            {soundEnabled ? <Volume2 size={19} /> : <VolumeX size={19} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleDark}
            aria-label="Toggle dark mode"
          >
            {darkMode ? <Sun size={19} /> : <Moon size={19} />}
          </button>
        </div>
      </header>

      {showPatternPicker && (
        <div className="dropdown-drawer">
          <div className="dropdown-drawer__head">
            <div>
              <strong>Winning Pattern</strong>
              <small> — {currentPatternMeta.description}</small>
            </div>
            {session.pattern === 'custom' && (
              <button
                type="button"
                className="preset-chip"
                onClick={() => {
                  setShowPatternPicker(false);
                  setShowCustomPatternModal(true);
                }}
              >
                <Pencil size={12} />
                <span>Edit</span>
              </button>
            )}
          </div>
          <div className="pattern-picker-grid">
            {WIN_PATTERNS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`pattern-chip ${session.pattern === p.id ? 'is-selected' : ''}`}
                onClick={() => {
                  onSessionChange({ ...session, pattern: p.id });
                  setShowPatternPicker(false);
                  if (p.id === 'custom') {
                    setShowCustomPatternModal(true);
                  }
                }}
              >
                <PatternMiniGrid
                  pattern={p.id}
                  customCells={p.id === 'custom' ? activeCustomPattern : undefined}
                  size="sm"
                />
                <span>{p.id === 'custom' ? 'Draw Custom' : p.shortName}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live Caller Strip (for Solo mode or Connected Host Room) */}
      {(session.isSolo || calledItems.length > 0) && (
        <section className="caller-strip">
          <div className="caller-strip__latest">
            {latestCall ? (
              <>
                <BingoBall key={latestCall.key} item={latestCall} size="sm" animate />
                <div className="caller-strip__meta">
                  <strong>
                    {latestCall.letter ? `${latestCall.letter}-${latestCall.number}` : latestCall.label}
                  </strong>
                  <span>
                    {latestCall.nickname
                      ? `${latestCall.nickname} • #${calledItems.length}`
                      : `Call #${calledItems.length}`}
                  </span>
                </div>
              </>
            ) : (
              <div className="caller-strip__meta">
                <strong>Ready to draw!</strong>
                <span>Tap Draw or Auto to start calling</span>
              </div>
            )}
          </div>

          <div className="caller-strip__controls">
            {session.isSolo && (
              <>
                <button
                  type="button"
                  className="btn btn--sm btn--primary"
                  onClick={drawSoloBall}
                >
                  Draw
                </button>
                <button
                  type="button"
                  className={`icon-btn icon-btn--pill ${soloAutoPlay ? 'is-active' : ''}`}
                  onClick={() => setSoloAutoPlay((v) => !v)}
                  aria-label={soloAutoPlay ? 'Pause auto caller' : 'Start auto caller'}
                  title="Auto-draw every 4.5s"
                >
                  {soloAutoPlay ? <Pause size={16} /> : <Play size={16} />}
                </button>
                <button
                  type="button"
                  className={`chip-toggle ${soloVoice ? 'is-on' : ''}`}
                  onClick={() => setSoloVoice((v) => !v)}
                  title="Voice announce balls"
                >
                  Voice
                </button>
              </>
            )}

            <button
              type="button"
              className={`chip-toggle ${assistEnabled ? 'is-on' : ''}`}
              onClick={() => setAssistEnabled((v) => !v)}
              title="Highlight called numbers on your card"
            >
              Hint
            </button>

            {calledItems.length > 0 && (
              <button
                type="button"
                className="icon-btn icon-btn--pill"
                onClick={() => setShowHistory((v) => !v)}
                aria-label="Show call history"
                title="Called numbers history"
              >
                <History size={16} />
              </button>
            )}
          </div>
        </section>
      )}

      {showHistory && calledItems.length > 0 && (
        <div className="history-drawer">
          <div className="history-drawer__head">
            <strong>Called History ({calledItems.length})</strong>
            <button type="button" className="icon-btn" onClick={() => setShowHistory(false)}>
              <X size={16} />
            </button>
          </div>
          <div className="history-balls-wrap">
            {[...calledItems].reverse().map((item) => (
              <span key={item.key} className="history-chip">
                {item.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Multi-card switcher bar */}
      <div className="card-tabs-bar">
        {session.cards.map((card, idx) => {
          const ev = cardEvaluations[idx];
          return (
            <button
              key={card.id}
              type="button"
              className={`card-tab ${idx === safeIdx ? 'is-active' : ''} ${ev.isWin ? 'is-bingo' : ''}`}
              onClick={() => setActiveCardIdx(idx)}
            >
              <span>{card.isCustom ? `Custom ${idx + 1}` : `Card ${idx + 1}`}</span>
              {ev.isWin ? (
                <span className="card-tab__dot is-bingo" />
              ) : ev.cellsRemaining === 1 ? (
                <span className="card-tab__dot is-close" />
              ) : null}
            </button>
          );
        })}

        {session.cards.length < MAX_CARDS && (
          <>
            <button
              type="button"
              className="card-tab card-tab--add"
              onClick={handleAddCard}
              aria-label="Add another random card"
            >
              <Plus size={14} />
              <span>Add</span>
            </button>
            <button
              type="button"
              className="card-tab card-tab--add"
              onClick={() => setCustomCardModalMode('create')}
              aria-label="Create a custom card"
            >
              <Pencil size={13} />
              <span>Custom</span>
            </button>
          </>
        )}
      </div>

      {/* Main Playable Bingo Card */}
      <main className="card-stage">
        {activeCard && (
          <BingoCardView
            card={activeCard}
            dauberId={session.dauberId}
            evaluation={activeEval}
            calledKeys={calledKeys}
            assistEnabled={assistEnabled && calledItems.length > 0}
            onToggleCell={handleToggleCell}
          />
        )}
      </main>

      {/* Bottom Dauber & Action Dock */}
      <footer className="player-dock">
        <div className="dauber-row">
          <div className="dauber-swatches" role="radiogroup" aria-label="Dauber ink color">
            {DAUBER_COLORS.map((color) => (
              <button
                key={color.id}
                type="button"
                role="radio"
                aria-checked={session.dauberId === color.id}
                aria-label={`${color.label} dauber`}
                className={`dauber-swatch ${session.dauberId === color.id ? 'is-selected' : ''}`}
                style={{ backgroundColor: color.hex }}
                onClick={() => onSessionChange({ ...session, dauberId: color.id })}
              />
            ))}
          </div>

          <div className="dock-mini-actions">
            <button
              type="button"
              className="mini-action-btn"
              onClick={() => setCustomCardModalMode('edit')}
              title="Customize squares on this card"
            >
              <Pencil size={14} />
              <span>Edit</span>
            </button>
            <button
              type="button"
              className="mini-action-btn"
              onClick={handleClearMarks}
              title="Clear marks on this card"
            >
              <RotateCcw size={14} />
              <span>Clear</span>
            </button>
            <button
              type="button"
              className="mini-action-btn"
              onClick={handleNewCard}
              title="Deal a brand new card"
            >
              <RefreshCw size={14} />
              <span>New</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          className={`btn btn--lg btn--full bingo-shout-btn ${anyCardWin || activeEval?.isWin ? 'is-ready' : ''}`}
          onClick={handleShoutBingo}
        >
          <Trophy size={20} />
          <span>{activeEval?.isWin ? 'SHOUT BINGO!' : 'Call / Check BINGO'}</span>
        </button>

        <div className="made-with-love made-with-love--compact">
          Made with <Heart size={13} fill="#E63946" color="#E63946" aria-hidden="true" /> love by{' '}
          <strong>Vimal</strong>
        </div>
      </footer>

      {showCustomPatternModal && (
        <CustomPatternModal
          initialCells={activeCustomPattern}
          onSave={(cells) => {
            onSessionChange({ ...session, pattern: 'custom', customPatternCells: cells });
            setShowCustomPatternModal(false);
          }}
          onClose={() => setShowCustomPatternModal(false)}
        />
      )}

      {customCardModalMode && (
        <CustomCardModal
          mode={session.mode}
          themeId={session.themeId}
          maxNumber={activeMaxNumber}
          freeSpace={session.freeSpace}
          initialCard={customCardModalMode === 'edit' ? activeCard : null}
          onSave={handleSaveCustomCard}
          onClose={() => setCustomCardModalMode(null)}
        />
      )}

      {/* BINGO Celebration & Verification Modal */}
      {claimedCardCode && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="BINGO Claim">
          <div className="modal-sheet modal-sheet--celebrate">
            <div className="celebrate-badge">
              <Sparkles size={28} />
            </div>
            <h2 className="celebrate-title">BINGO!</h2>
            <p className="celebrate-copy">
              {session.isSolo
                ? `Awesome job, ${session.playerName}! You completed ${currentPatternMeta.name}!`
                : `Show this Card Code to the Host so they can verify your win:`}
            </p>

            <div className="claim-code-box">
              <span>CARD CODE</span>
              <strong>#{claimedCardCode}</strong>
            </div>

            {claimFeedback && (
              <div className={`verify-banner ${claimFeedback.valid ? 'is-valid' : 'is-invalid'}`}>
                <CheckCircle2 size={20} />
                <div>
                  <strong>{claimFeedback.valid ? 'Host Confirmed!' : 'Host Checked'}</strong>
                  <p>{claimFeedback.message}</p>
                </div>
              </div>
            )}

            {!claimFeedback && session.roomCode && !session.isSolo && syncStatus === 'live' && (
              <p className="claim-sync-note">Sent directly to Host Room {session.roomCode}…</p>
            )}

            <div className="modal-actions-row">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setClaimedCardCode(null)}
              >
                Keep Playing
              </button>
              {session.isSolo ? (
                <button type="button" className="btn btn--primary" onClick={handleResetSolo}>
                  Play Again
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    handleNewCard();
                    setClaimedCardCode(null);
                  }}
                >
                  New Card
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
