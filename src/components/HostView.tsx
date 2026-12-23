import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  Dices,
  Heart,
  Megaphone,
  Moon,
  Pause,
  Pencil,
  Play,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sun,
  Ticket,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import {
  DEFAULT_CUSTOM_PATTERN,
  DEFAULT_MAX_NUMBER,
  LETTER_COLORS,
  WIN_PATTERNS,
  clampMaxNumber,
  createPlayerCard,
  evaluatePattern,
  getAllThemePacks,
  getColumnRanges,
  getFullPool,
  getThemePackById,
} from '../engine/bingoEngine';
import { RoomSyncClient, type SyncTransportStatus } from '../engine/roomSync';
import {
  announceCalledItem,
  playBallDrawSound,
  playClaimAlert,
  playDaubSound,
  playUndaubSound,
  triggerHaptic,
} from '../engine/sound';
import { useWakeLock } from '../engine/wakeLock';
import type {
  BingoClaim,
  CalledItem,
  GameMode,
  HostGameState,
  PlayerCard,
  RosterMember,
  WinPatternId,
} from '../types/bingo';
import { BingoBall } from './BingoBall';
import { BingoCardView } from './BingoCardView';
import { CustomPatternModal } from './CustomPatternModal';
import { InviteModal } from './InviteModal';
import { PatternMiniGrid } from './PatternMiniGrid';
import { VerifyCardModal } from './VerifyCardModal';

export interface HostSessionData {
  roomCode: string;
  mode: GameMode;
  themeId: string;
  maxNumber?: number;
  pattern: WinPatternId;
  customPatternCells?: number[];
  freeSpace: boolean;
  called: CalledItem[];
  hostCard: PlayerCard;
}

interface HostViewProps {
  session: HostSessionData;
  onSessionChange: (next: HostSessionData) => void;
  onExit: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
}

export const HostView: React.FC<HostViewProps> = ({
  session,
  onSessionChange,
  onExit,
  darkMode,
  onToggleDark,
}) => {
  const [hostTab, setHostTab] = useState<'caller' | 'mycard'>('caller');
  const [autoPlay, setAutoPlay] = useState(false);
  const [autoSpeedSec, setAutoSpeedSec] = useState<number>(6);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [nicknamesEnabled, setNicknamesEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [showCustomPatternModal, setShowCustomPatternModal] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState<{ open: boolean; claim: BingoClaim | null }>({
    open: false,
    claim: null,
  });
  const [pendingClaims, setPendingClaims] = useState<BingoClaim[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncTransportStatus>('offline');
  const [players, setPlayers] = useState<RosterMember[]>([]);

  const syncRef = useRef<RoomSyncClient | null>(null);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  useWakeLock(true);

  const allThemes = useMemo(() => getAllThemePacks(), []);
  const activeThemePack = useMemo(
    () => getThemePackById(session.themeId, allThemes),
    [session.themeId, allThemes]
  );

  const activeMaxNumber = clampMaxNumber(session.maxNumber ?? DEFAULT_MAX_NUMBER);
  const columnRanges = useMemo(() => getColumnRanges(activeMaxNumber), [activeMaxNumber]);

  const activeCustomPattern =
    session.customPatternCells && session.customPatternCells.length > 0
      ? session.customPatternCells
      : DEFAULT_CUSTOM_PATTERN;

  const fullPool = useMemo(
    () => getFullPool(session.mode, session.themeId, undefined, activeMaxNumber),
    [session.mode, session.themeId, activeMaxNumber]
  );

  // Filter out any stale called items that don't belong to the active pool
  const validPoolKeys = useMemo(() => new Set(fullPool.map((i) => i.key)), [fullPool]);
  const activeCalled = useMemo(
    () => session.called.filter((c) => validPoolKeys.has(c.key)),
    [session.called, validPoolKeys]
  );

  const calledKeySet = useMemo(() => new Set(activeCalled.map((c) => c.key)), [activeCalled]);
  const remainingPool = useMemo(
    () => fullPool.filter((item) => !calledKeySet.has(item.key)),
    [fullPool, calledKeySet]
  );
  const latestCall = activeCalled.length > 0 ? activeCalled[activeCalled.length - 1] : null;
  const recentFive = useMemo(() => [...activeCalled].reverse().slice(0, 5), [activeCalled]);

  const buildHostState = (s: HostSessionData): HostGameState => {
    const safeMax = clampMaxNumber(s.maxNumber ?? DEFAULT_MAX_NUMBER);
    const pool = getFullPool(s.mode, s.themeId, undefined, safeMax);
    const poolSet = new Set(pool.map((i) => i.key));
    const cleanCalled = s.called.filter((c) => poolSet.has(c.key));
    const pack = s.mode === 'familyTheme' ? getThemePackById(s.themeId) : undefined;
    return {
      roomCode: s.roomCode,
      mode: s.mode,
      themeId: s.themeId,
      maxNumber: safeMax,
      customThemeName: pack?.isCustom ? pack.name : undefined,
      customThemeItems: pack?.isCustom ? pack.items : undefined,
      pattern: s.pattern,
      customPatternCells:
        s.pattern === 'custom'
          ? s.customPatternCells && s.customPatternCells.length > 0
            ? s.customPatternCells
            : DEFAULT_CUSTOM_PATTERN
          : undefined,
      freeSpace: s.freeSpace,
      called: cleanCalled,
      poolRemaining: Math.max(0, pool.length - cleanCalled.length),
      updatedAt: Date.now(),
    };
  };

  useEffect(() => {
    const client = new RoomSyncClient({
      roomCode: session.roomCode,
      role: 'host',
      name: 'Host',
      initialState: buildHostState(sessionRef.current),
      callbacks: {
        onStatusChange: setSyncStatus,
        onRoster: (info) => setPlayers(info.players),
        onBingoClaim: (claim) => {
          setAutoPlay(false);
          playClaimAlert(true);
          triggerHaptic([60, 40, 60]);
          setPendingClaims((prev) => [claim, ...prev.filter((c) => c.claimId !== claim.claimId)]);
        },
      },
    });
    syncRef.current = client;
    return () => {
      client.close();
      syncRef.current = null;
    };
  }, [session.roomCode]);

  // Publish host state whenever game data changes
  useEffect(() => {
    syncRef.current?.publishHostState(buildHostState(session));
  }, [
    session.called,
    session.pattern,
    session.customPatternCells,
    session.mode,
    session.themeId,
    session.maxNumber,
    session.freeSpace,
    session.roomCode,
  ]);

  const drawNextBall = () => {
    const cur = sessionRef.current;
    const safeMax = clampMaxNumber(cur.maxNumber ?? DEFAULT_MAX_NUMBER);
    const pool = getFullPool(cur.mode, cur.themeId, undefined, safeMax);
    const poolSet = new Set(pool.map((i) => i.key));
    const cleanCalled = cur.called.filter((c) => poolSet.has(c.key));
    const already = new Set(cleanCalled.map((c) => c.key));
    const left = pool.filter((item) => !already.has(item.key));
    if (left.length === 0) {
      setAutoPlay(false);
      return;
    }
    const picked = left[Math.floor(Math.random() * left.length)];
    const called: CalledItem = { ...picked, calledAt: Date.now() };
    playBallDrawSound(soundEnabled);
    triggerHaptic(22);
    announceCalledItem(called, {
      enabled: voiceEnabled,
      includeNickname: nicknamesEnabled,
    });
    onSessionChange({
      ...cur,
      called: [...cleanCalled, called],
    });
  };

  useEffect(() => {
    if (!autoPlay) return;
    const timer = window.setInterval(drawNextBall, autoSpeedSec * 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, autoSpeedSec, soundEnabled, voiceEnabled, nicknamesEnabled]);

  const handleUndo = () => {
    if (activeCalled.length === 0) return;
    onSessionChange({
      ...session,
      called: activeCalled.slice(0, -1),
    });
  };

  const handleResetGame = () => {
    setAutoPlay(false);
    setPendingClaims([]);
    onSessionChange({
      ...session,
      called: [],
      hostCard: createPlayerCard(
        session.mode,
        session.themeId,
        session.freeSpace,
        undefined,
        activeMaxNumber
      ),
    });
  };

  const handleSwitchMaxNumber = (nextMax: number) => {
    const clamped = clampMaxNumber(nextMax);
    setAutoPlay(false);
    setPendingClaims([]);
    onSessionChange({
      ...session,
      maxNumber: clamped,
      called: [],
      hostCard: createPlayerCard(
        session.mode,
        session.themeId,
        session.freeSpace,
        undefined,
        clamped
      ),
    });
  };

  const handleSwitchTheme = (nextThemeId: string) => {
    setAutoPlay(false);
    setPendingClaims([]);
    onSessionChange({
      ...session,
      themeId: nextThemeId,
      called: [],
      hostCard: createPlayerCard(
        session.mode,
        nextThemeId,
        session.freeSpace,
        undefined,
        activeMaxNumber
      ),
    });
  };

  const handlePatternChange = (nextPattern: WinPatternId) => {
    onSessionChange({ ...session, pattern: nextPattern });
    if (nextPattern === 'custom') {
      setShowCustomPatternModal(true);
    }
  };

  const hostCardEval = useMemo(
    () => evaluatePattern(session.hostCard.marked, session.pattern, activeCustomPattern),
    [session.hostCard.marked, session.pattern, activeCustomPattern]
  );

  const handleToggleHostCardCell = (index: number) => {
    const cell = session.hostCard.cells[index];
    if (cell.isFree) return;
    const nextMarked = [...session.hostCard.marked];
    const willMark = !nextMarked[index];
    nextMarked[index] = willMark;
    if (willMark) playDaubSound(soundEnabled);
    else playUndaubSound(soundEnabled);
    onSessionChange({
      ...session,
      hostCard: { ...session.hostCard, marked: nextMarked },
    });
  };

  return (
    <div className="game-screen game-screen--host">
      <header className="game-topbar">
        <button type="button" className="icon-btn" onClick={onExit} aria-label="Back to lobby">
          <ArrowLeft size={20} />
        </button>

        <div className="topbar-center-group">
          <button
            type="button"
            className="room-code-pill"
            onClick={() => setShowInvite(true)}
            title="Show QR code & invite link"
          >
            <QrCode size={14} />
            <span>Room {session.roomCode}</span>
            {syncStatus === 'live' && <Wifi size={12} className="text-emerald" />}
          </button>

          {players.length > 0 && (
            <span className="status-pill status-pill--live">
              <Users size={13} />
              <span>{players.length}</span>
            </span>
          )}
        </div>

        <div className="topbar-right-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setVerifyTarget({ open: true, claim: null })}
            aria-label="Verify player card"
            title="Verify any player's Card Code"
          >
            <ShieldCheck size={20} />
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

      {/* Incoming BINGO Claim Notifications */}
      {pendingClaims.length > 0 && (
        <section className="claim-alert-stack">
          {pendingClaims.map((claim) => (
            <div key={claim.claimId} className="claim-alert-card">
              <div className="claim-alert-card__info">
                <BellRing size={18} />
                <div>
                  <strong>{claim.playerName} shouted BINGO!</strong>
                  <span>Card #{claim.cardCode}</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn--sm btn--success"
                onClick={() => setVerifyTarget({ open: true, claim })}
              >
                Verify
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Host view switch: Caller vs Play Along */}
      <div className="host-mode-bar">
        <div className="host-tabs">
          <button
            type="button"
            className={`host-tab ${hostTab === 'caller' ? 'is-active' : ''}`}
            onClick={() => setHostTab('caller')}
          >
            <Megaphone size={16} />
            <span>Caller Board</span>
          </button>
          <button
            type="button"
            className={`host-tab ${hostTab === 'mycard' ? 'is-active' : ''}`}
            onClick={() => setHostTab('mycard')}
          >
            <Ticket size={16} />
            <span>Play Along</span>
            {hostCardEval.isWin && <span className="card-tab__dot is-bingo" />}
          </button>
        </div>

        <button
          type="button"
          className="btn btn--sm btn--secondary"
          onClick={() => setShowInvite(true)}
        >
          <QrCode size={15} />
          <span>Invite</span>
        </button>
      </div>

      {hostTab === 'caller' ? (
        <main className="host-main">
          <div className="host-caller-col">
            {/* Big Ball Reveal Stage */}
          <section className="caller-hero-card">
            <div className="caller-hero-top">
              <div className="caller-count-badge">
                <strong>{activeCalled.length}</strong> / {fullPool.length} called
              </div>
              <div className="caller-pattern-select">
                <PatternMiniGrid
                  pattern={session.pattern}
                  customCells={session.pattern === 'custom' ? activeCustomPattern : undefined}
                  size="sm"
                />
                <select
                  aria-label="Winning pattern"
                  className="inline-select"
                  value={session.pattern}
                  onChange={(e) => handlePatternChange(e.target.value as WinPatternId)}
                >
                  {WIN_PATTERNS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                {session.pattern === 'custom' && (
                  <button
                    type="button"
                    className="inline-edit-btn"
                    onClick={() => setShowCustomPatternModal(true)}
                    aria-label="Edit custom winning pattern"
                    title="Edit custom winning pattern"
                  >
                    <Pencil size={13} />
                  </button>
                )}
              </div>
            </div>

            {session.mode === 'classic75' && (
              <div className="host-theme-switcher">
                <span className="host-theme-switcher__label">Ball Range:</span>
                <div className="host-range-pills">
                  {[75, 90, 100].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`speed-pill ${activeMaxNumber === n ? 'is-selected' : ''}`}
                      onClick={() => handleSwitchMaxNumber(n)}
                    >
                      1–{n}
                    </button>
                  ))}
                  {![75, 90, 100].includes(activeMaxNumber) && (
                    <span className="speed-pill is-selected">1–{activeMaxNumber}</span>
                  )}
                </div>
              </div>
            )}

            {session.mode === 'familyTheme' && (
              <div className="host-theme-switcher">
                <span className="host-theme-switcher__label">Active Theme:</span>
                <select
                  aria-label="Switch Family Theme Pack"
                  className="inline-select host-theme-select"
                  value={session.themeId}
                  onChange={(e) => handleSwitchTheme(e.target.value)}
                >
                  {allThemes.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {pack.emoji} {pack.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="caller-ball-stage">
              {latestCall ? (
                <>
                  <BingoBall key={latestCall.key} item={latestCall} size="lg" animate />
                  {latestCall.nickname && nicknamesEnabled && (
                    <p className="caller-nickname">“{latestCall.nickname}”</p>
                  )}
                </>
              ) : (
                <div className="caller-empty-ball">
                  <Dices size={36} />
                  <span>
                    {session.mode === 'classic75'
                      ? 'Ready to draw!'
                      : `${activeThemePack.emoji} ${activeThemePack.name}`}
                  </span>
                </div>
              )}
            </div>

            <div className="caller-primary-actions">
              <button
                type="button"
                className="btn btn--primary btn--lg caller-draw-btn"
                onClick={drawNextBall}
                disabled={remainingPool.length === 0}
              >
                <Dices size={22} />
                <span>
                  {remainingPool.length === 0
                    ? 'All Items Drawn!'
                    : activeCalled.length === 0
                      ? session.mode === 'classic75'
                        ? 'Draw First Ball'
                        : 'Draw First Prompt'
                      : session.mode === 'classic75'
                        ? 'Draw Next Ball'
                        : 'Draw Next Prompt'}
                </span>
              </button>

              <button
                type="button"
                className={`btn btn--lg caller-auto-btn ${autoPlay ? 'btn--accent' : 'btn--secondary'}`}
                onClick={() => setAutoPlay((v) => !v)}
                disabled={remainingPool.length === 0}
                aria-label={autoPlay ? 'Pause auto-draw' : 'Start auto-draw'}
              >
                {autoPlay ? <Pause size={20} /> : <Play size={20} />}
                <span>{autoPlay ? 'Pause' : 'Auto'}</span>
              </button>
            </div>

            <div className="caller-settings-strip">
              <button
                type="button"
                className={`chip-toggle ${voiceEnabled ? 'is-on' : ''}`}
                onClick={() => setVoiceEnabled((v) => !v)}
              >
                {voiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                <span>Voice</span>
              </button>

              {session.mode === 'classic75' && (
                <button
                  type="button"
                  className={`chip-toggle ${nicknamesEnabled ? 'is-on' : ''}`}
                  onClick={() => setNicknamesEnabled((v) => !v)}
                >
                  <span>Nicknames</span>
                </button>
              )}

              <button
                type="button"
                className={`chip-toggle ${soundEnabled ? 'is-on' : ''}`}
                onClick={() => setSoundEnabled((v) => !v)}
              >
                <span>SFX</span>
              </button>

              <div className="speed-pills" aria-label="Auto-draw speed">
                {[4, 6, 10].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    className={`speed-pill ${autoSpeedSec === sec ? 'is-selected' : ''}`}
                    onClick={() => setAutoSpeedSec(sec)}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Recent 5 Balls Tray */}
          {recentFive.length > 0 && (
            <section className="recent-tray">
              <span className="recent-tray__label">Recent</span>
              <div className="recent-tray__balls">
                {recentFive.map((item) => (
                  <BingoBall key={item.key} item={item} size="sm" />
                ))}
              </div>
              <div className="recent-tray__actions">
                <button
                  type="button"
                  className="icon-btn icon-btn--pill"
                  onClick={handleUndo}
                  title="Undo last draw"
                  aria-label="Undo last draw"
                >
                  <Undo2 size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn--pill"
                  onClick={handleResetGame}
                  title="Start fresh round"
                  aria-label="Reset round"
                >
                  <RotateCcw size={15} />
                </button>
              </div>
            </section>
          )}
          </div>

          {/* Full Master Board */}
          <section className="master-board-card">
            <div className="master-board-head">
              <div>
                <strong>
                  {session.mode === 'classic75'
                    ? `Master Board (1–${activeMaxNumber})`
                    : `${activeThemePack.name} Board`}
                </strong>
                {session.mode === 'classic75' && (
              <div className="host-theme-switcher">
                <span className="host-theme-switcher__label">Ball Range:</span>
                <div className="host-range-pills">
                  {[75, 90, 100].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`speed-pill ${activeMaxNumber === n ? 'is-selected' : ''}`}
                      onClick={() => handleSwitchMaxNumber(n)}
                    >
                      1–{n}
                    </button>
                  ))}
                  {![75, 90, 100].includes(activeMaxNumber) && (
                    <span className="speed-pill is-selected">1–{activeMaxNumber}</span>
                  )}
                </div>
              </div>
            )}

            {session.mode === 'familyTheme' && (
                  <small className="master-board-sub">
                    {activeCalled.length === 0
                      ? 'Highlighted as prompts are drawn'
                      : `${activeCalled.length} of ${fullPool.length} drawn`}
                  </small>
                )}
              </div>
              <button
                type="button"
                className="btn btn--sm btn--secondary"
                onClick={() => setVerifyTarget({ open: true, claim: null })}
              >
                <ShieldCheck size={15} />
                <span>Verify Card</span>
              </button>
            </div>

            {session.mode === 'classic75' ? (
              <div className="master-75-rows">
                {columnRanges.map((range) => {
                  const count = range.max - range.min + 1;
                  return (
                    <div key={range.letter} className="master-row">
                      <span
                        className="master-row__letter"
                        style={{ backgroundColor: LETTER_COLORS[range.letter].bg }}
                      >
                        {range.letter}
                      </span>
                      <div className="master-row__nums">
                        {Array.from({ length: count }, (_, i) => {
                          const num = range.min + i;
                          const key = `${range.letter}-${num}`;
                          const isCalled = calledKeySet.has(key);
                          const isLatest = latestCall?.key === key;
                          return (
                            <span
                              key={num}
                              className={`master-num ${isCalled ? 'is-called' : ''} ${isLatest ? 'is-latest' : ''}`}
                            >
                              {num}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="theme-master-grid">
                {fullPool.map((item) => {
                  const isCalled = calledKeySet.has(item.key);
                  const isLatest = latestCall?.key === item.key;
                  return (
                    <span
                      key={item.key}
                      className={`theme-master-chip ${isCalled ? 'is-called' : ''} ${isLatest ? 'is-latest' : ''}`}
                    >
                      {item.label}
                    </span>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      ) : (
        <main className="host-playalong-stage">
          <div className="caller-strip">
            <div className="caller-strip__latest">
              {latestCall ? (
                <>
                  <BingoBall key={latestCall.key} item={latestCall} size="sm" animate />
                  <div className="caller-strip__meta">
                    <strong>{latestCall.label}</strong>
                    <span>{activeCalled.length} called</span>
                  </div>
                </>
              ) : (
                <div className="caller-strip__meta">
                  <strong>No draws yet</strong>
                  <span>Tap Draw to call while you play</span>
                </div>
              )}
            </div>
            <div className="caller-strip__controls">
              <button
                type="button"
                className="btn btn--sm btn--primary"
                onClick={drawNextBall}
                disabled={remainingPool.length === 0}
              >
                Draw
              </button>
              <button
                type="button"
                className={`icon-btn icon-btn--pill ${autoPlay ? 'is-active' : ''}`}
                onClick={() => setAutoPlay((v) => !v)}
                aria-label="Toggle auto draw"
              >
                {autoPlay ? <Pause size={15} /> : <Play size={15} />}
              </button>
            </div>
          </div>

          <BingoCardView
            card={session.hostCard}
            dauberId="teal"
            evaluation={hostCardEval}
            calledKeys={calledKeySet}
            assistEnabled={true}
            onToggleCell={handleToggleHostCardCell}
          />
        </main>
      )}

      <footer className="made-with-love made-with-love--compact">
        Made with <Heart size={13} fill="#E63946" color="#E63946" aria-hidden="true" /> by{' '}
        <strong>Vimal</strong>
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

      {showInvite && (
        <InviteModal
          roomCode={session.roomCode}
          mode={session.mode}
          themeId={session.themeId}
          maxNumber={activeMaxNumber}
          pattern={session.pattern}
          customPatternCells={session.pattern === 'custom' ? activeCustomPattern : undefined}
          freeSpace={session.freeSpace}
          onClose={() => setShowInvite(false)}
        />
      )}

      {verifyTarget.open && (
        <VerifyCardModal
          mode={session.mode}
          themeId={session.themeId}
          maxNumber={activeMaxNumber}
          pattern={session.pattern}
          customPatternCells={session.pattern === 'custom' ? activeCustomPattern : undefined}
          freeSpace={session.freeSpace}
          called={activeCalled}
          initialClaim={verifyTarget.claim}
          onResolveClaim={(claim, valid, message) => {
            syncRef.current?.sendClaimResult({
              claimId: claim.claimId,
              cardCode: claim.cardCode,
              playerName: claim.playerName,
              valid,
              message,
            });
            setPendingClaims((prev) => prev.filter((c) => c.claimId !== claim.claimId));
          }}
          onClose={() => setVerifyTarget({ open: false, claim: null })}
        />
      )}
    </div>
  );
};
