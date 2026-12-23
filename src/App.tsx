import React, { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_CUSTOM_PATTERN,
  DEFAULT_MAX_NUMBER,
  WIN_PATTERNS,
  clampMaxNumber,
  createPlayerCard,
  decodePatternMask,
  generateCode,
  getAllThemePacks,
  getThemePackById,
  normalizeCode,
} from './engine/bingoEngine';
import { usePwaInstall } from './engine/usePwaInstall';
import type { GameMode, WinPatternId } from './types/bingo';
import { HostView, type HostSessionData } from './components/HostView';
import { LobbyView, type LaunchConfig } from './components/LobbyView';
import { PlayerView, type PlayerSessionData } from './components/PlayerView';

const STORAGE_KEYS = {
  player: 'family-bingo:player-session:v1',
  host: 'family-bingo:host-session:v1',
  name: 'family-bingo:player-name:v1',
  dark: 'family-bingo:dark-mode:v1',
};

function loadJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export const App: React.FC = () => {
  const [screen, setScreen] = useState<'lobby' | 'player' | 'host'>('lobby');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.dark);
    if (saved !== null) return saved === '1';
    return false;
  });

  const [savedName, setSavedName] = useState<string>(
    () => localStorage.getItem(STORAGE_KEYS.name) || ''
  );
  const [playerSession, setPlayerSession] = useState<PlayerSessionData | null>(() =>
    loadJson<PlayerSessionData>(STORAGE_KEYS.player)
  );
  const [hostSession, setHostSession] = useState<HostSessionData | null>(() =>
    loadJson<HostSessionData>(STORAGE_KEYS.host)
  );

  const pwa = usePwaInstall();

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
    localStorage.setItem(STORAGE_KEYS.dark, darkMode ? '1' : '0');
  }, [darkMode]);

  // Handle deep-link QR invites (?join=ROOM&mode=...&pattern=...&cm=...&theme=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = normalizeCode(params.get('join') || '');
    if (!joinCode) return;

    const allPacks = getAllThemePacks();
    const rawMode = params.get('mode');
    const mode: GameMode = rawMode === 'familyTheme' ? 'familyTheme' : 'classic75';
    const rawTheme = params.get('theme') || allPacks[0].id;
    const themeId = allPacks.some((p) => p.id === rawTheme) ? rawTheme : allPacks[0].id;
    const rawPattern = params.get('pattern') as WinPatternId | null;
    const pattern: WinPatternId = WIN_PATTERNS.some((p) => p.id === rawPattern)
      ? (rawPattern as WinPatternId)
      : 'line';
    const customPatternCells =
      pattern === 'custom' ? decodePatternMask(params.get('cm')) : DEFAULT_CUSTOM_PATTERN;
    const rawMax = Number(params.get('max'));
    const maxNumber = Number.isFinite(rawMax) && rawMax > 0 ? clampMaxNumber(rawMax) : DEFAULT_MAX_NUMBER;
    const freeSpace = params.get('free') !== '0';

    const newSession: PlayerSessionData = {
      isSolo: false,
      roomCode: joinCode,
      playerName: savedName || 'Player',
      mode,
      themeId,
      maxNumber,
      pattern,
      customPatternCells,
      freeSpace,
      cards: [createPlayerCard(mode, themeId, freeSpace, undefined, maxNumber)],
      dauberId: 'teal',
      soloCalled: [],
    };
    setPlayerSession(newSession);
    localStorage.setItem(STORAGE_KEYS.player, JSON.stringify(newSession));
    setScreen('player');

    window.history.replaceState({}, '', window.location.pathname);
  }, [savedName]);

  const updatePlayerSession = useCallback((next: PlayerSessionData) => {
    setPlayerSession(next);
    try {
      localStorage.setItem(STORAGE_KEYS.player, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const updateHostSession = useCallback((next: HostSessionData) => {
    setHostSession(next);
    try {
      localStorage.setItem(STORAGE_KEYS.host, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const clearPlayerSession = useCallback(() => {
    setPlayerSession(null);
    localStorage.removeItem(STORAGE_KEYS.player);
  }, []);

  const clearHostSession = useCallback(() => {
    setHostSession(null);
    localStorage.removeItem(STORAGE_KEYS.host);
  }, []);

  const handleLaunch = (config: LaunchConfig) => {
    if (config.playerName) {
      setSavedName(config.playerName);
      localStorage.setItem(STORAGE_KEYS.name, config.playerName);
    }

    if (config.role === 'host') {
      const safeMax = clampMaxNumber(config.maxNumber);
      const nextHost: HostSessionData = {
        roomCode: generateCode(4),
        mode: config.mode,
        themeId: config.themeId,
        maxNumber: safeMax,
        pattern: config.pattern,
        customPatternCells: config.customPatternCells,
        freeSpace: config.freeSpace,
        called: [],
        hostCard: createPlayerCard(config.mode, config.themeId, config.freeSpace, undefined, safeMax),
      };
      updateHostSession(nextHost);
      setScreen('host');
      return;
    }

    const safeMax = clampMaxNumber(config.maxNumber);
    const extraNeeded = Math.max(0, config.cardCount - config.customCards.length);
    const generated = Array.from({ length: extraNeeded }, () =>
      createPlayerCard(config.mode, config.themeId, config.freeSpace, undefined, safeMax)
    );
    const cards = [...config.customCards, ...generated];
    if (cards.length === 0) {
      cards.push(createPlayerCard(config.mode, config.themeId, config.freeSpace, undefined, safeMax));
    }

    const nextPlayer: PlayerSessionData = {
      isSolo: config.role === 'solo',
      roomCode: config.role === 'player' ? config.roomCode : undefined,
      playerName: config.playerName,
      mode: config.mode,
      themeId: config.themeId,
      maxNumber: safeMax,
      pattern: config.pattern,
      customPatternCells: config.customPatternCells,
      freeSpace: config.freeSpace,
      cards,
      dauberId: playerSession?.dauberId ?? 'teal',
      soloCalled: [],
    };
    updatePlayerSession(nextPlayer);
    setScreen('player');
  };

  const playerResumeLabel = playerSession
    ? `${playerSession.mode === 'classic75' ? `${clampMaxNumber(playerSession.maxNumber)}-Ball` : getThemePackById(playerSession.themeId).name} • ${playerSession.cards.length} ${playerSession.cards.length === 1 ? 'card' : 'cards'}`
    : null;

  const hostResumeLabel = hostSession
    ? `${hostSession.mode === 'classic75' ? `${clampMaxNumber(hostSession.maxNumber)}-Ball` : getThemePackById(hostSession.themeId).name} • #${hostSession.roomCode}`
    : null;

  if (screen === 'player' && playerSession) {
    return (
      <PlayerView
        session={playerSession}
        onSessionChange={updatePlayerSession}
        onExit={() => setScreen('lobby')}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((v) => !v)}
      />
    );
  }

  if (screen === 'host' && hostSession) {
    return (
      <HostView
        key={hostSession.roomCode}
        session={hostSession}
        onSessionChange={updateHostSession}
        onExit={() => setScreen('lobby')}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((v) => !v)}
      />
    );
  }

  return (
    <LobbyView
      darkMode={darkMode}
      onToggleDark={() => setDarkMode((v) => !v)}
      defaultPlayerName={savedName}
      playerResumeLabel={playerResumeLabel}
      hostResumeLabel={hostResumeLabel}
      onResumePlayer={() => setScreen('player')}
      onResumeHost={() => setScreen('host')}
      onClearPlayerSession={clearPlayerSession}
      onClearHostSession={clearHostSession}
      onLaunch={handleLaunch}
      canPromptInstall={pwa.canPromptInstall}
      showIosHint={pwa.showIosHint}
      onInstallPwa={() => {
        pwa.promptInstall();
      }}
    />
  );
};

export default App;
